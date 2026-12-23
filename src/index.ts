import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";

const execFileAsync = promisify(execFile);

const server = new McpServer({
    name: "classroom50-mcp",
    version: "0.2.0",
});

interface RunOptions {
    cwd?: string | undefined;
    verbose?: boolean | undefined;
}

async function runGhTeacher(args: string[], options: RunOptions = {}) {
    const finalArgs = options.verbose ? ["teacher", "-v", ...args] : ["teacher", ...args];

    try {
        const { stdout, stderr } = await execFileAsync("gh", finalArgs, {
            ...(options.cwd ? { cwd: options.cwd } : {}),
            timeout: 120_000,
            maxBuffer: 10 * 1024 * 1024,
        });

        const output = [stdout, stderr].filter(Boolean).join("\n").trim();
        return {
            content: [{ type: "text" as const, text: output || "Comando concluído sem saída." }],
        };
    } catch (error: any) {
        const details = [error.stdout, error.stderr, error.message]
            .filter(Boolean)
            .join("\n")
            .trim();

        return {
            isError: true,
            content: [{ type: "text" as const, text: `Erro ao executar gh ${finalArgs.join(" ")}:\n${details}` }],
        };
    }
}

const commonOptionsSchema = {
    args: z
        .array(z.string())
        .default([])
        .describe("Argumentos e flags adicionais (consulte classroom50_help antes se tiver dúvida)"),
    verbose: z
        .boolean()
        .default(false)
        .describe("Ativa a flag -v/--verbose para exibir detalhes de API e git"),
    cwd: z
        .string()
        .optional()
        .describe("Diretório de trabalho local (ex: clone do repositório classroom50)"),
};

// 1. Help (suporta comandos aninhados, ex: "assignment", "roster sync")
server.tool(
    "classroom50_help",
    "Exibe a ajuda do gh teacher ou de um subcomando específico (inclusive subcomandos aninhados).",
    {
        command: z
            .string()
            .optional()
            .describe("Comando ou caminho de subcomando (ex: 'assignment', 'roster', 'autograder', 'audit')"),
    },
    async ({ command }) => {
        const parts = command ? command.trim().split(/\s+/).filter(Boolean) : [];
        return runGhTeacher([...parts, "--help"]);
    }
);

const ASSIGNMENT_ACTIONS = [
    "add",
    "enable-autograder",
    "feedback-pr",
    "list",
    "lock",
    "remove",
    "rename",
    "reuse",
    "submission-mode",
    "test",
] as const;

// 2. Assignment
server.tool(
    "classroom50_assignment",
    "Gerencia assignments em <org>/classroom50/<classroom>/assignments.json (gh teacher assignment).",
    {
        action: z
            .enum(ASSIGNMENT_ACTIONS)
            .describe("Subcomando de gh teacher assignment"),
        ...commonOptionsSchema,
    },
    async ({ action, args, verbose, cwd }) => {
        return runGhTeacher(["assignment", action, ...args], { cwd, verbose });
    }
);

const ROSTER_ACTIONS = [
    "add",
    "cancel-invite",
    "import",
    "invite",
    "list",
    "remove",
    "sync",
    "update",
] as const;

// 3. Roster
server.tool(
    "classroom50_roster",
    "Gerencia o roster.csv da turma em <org>/classroom50/<classroom>/roster.csv (gh teacher roster).",
    {
        action: z
            .enum(ROSTER_ACTIONS)
            .describe("Subcomando de gh teacher roster"),
        ...commonOptionsSchema,
    },
    async ({ action, args, verbose, cwd }) => {
        return runGhTeacher(["roster", action, ...args], { cwd, verbose });
    }
);

const AUTOGRADER_ACTIONS = [
    "list",
    "remove",
    "set-default",
    "show",
] as const;

// 4. Autograder
server.tool(
    "classroom50_autograder",
    "Gerencia o autograder padrão da turma no Classroom 50 (gh teacher autograder).",
    {
        action: z
            .enum(AUTOGRADER_ACTIONS)
            .describe("Subcomando de gh teacher autograder"),
        ...commonOptionsSchema,
    },
    async ({ action, args, verbose, cwd }) => {
        return runGhTeacher(["autograder", action, ...args], { cwd, verbose });
    }
);

// 5. Audit (read-only)
server.tool(
    "classroom50_audit",
    "Audita as permissões e bloqueios de membros da organização no GitHub (somente leitura).",
    {
        org: z
            .string()
            .optional()
            .describe("Nome da organização GitHub a auditar (opcional se inferido do contexto/args)"),
        ...commonOptionsSchema,
    },
    async ({ org, args, verbose, cwd }) => {
        const cmdArgs = org ? ["audit", org, ...args] : ["audit", ...args];
        return runGhTeacher(cmdArgs, { cwd, verbose });
    }
);

// 6. Download
server.tool(
    "classroom50_download",
    "Clona todos os repositórios de submissão dos alunos para um assignment (gh teacher download).",
    {
        ...commonOptionsSchema,
    },
    async ({ args, verbose, cwd }) => {
        return runGhTeacher(["download", ...args], { cwd, verbose });
    }
);

// 7. Executor genérico controlado para os demais subcomandos seguros
const ALLOWED_SUBCOMMANDS = new Set([
    "assignment",
    "audit",
    "autograder",
    "classroom",
    "download",
    "group",
    "member",
    "roster",
    "staff",
    "team",
    "whoami",
]);

server.tool(
    "classroom50_run",
    "Executa um subcomando permitido do gh teacher passando argumentos como lista.",
    {
        subcommand: z.string().describe("Subcomando do gh teacher"),
        ...commonOptionsSchema,
    },
    async ({ subcommand, args, verbose, cwd }) => {
        if (!ALLOWED_SUBCOMMANDS.has(subcommand)) {
            return {
                isError: true,
                content: [
                    {
                        type: "text",
                        text: `Subcomando "${subcommand}" não está na allowlist. Permitidos: ${[
                            ...ALLOWED_SUBCOMMANDS,
                        ].join(", ")}`,
                    },
                ],
            };
        }

        return runGhTeacher([subcommand, ...args], { cwd, verbose });
    }
);

async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
}

main().catch((err) => {
    console.error("Falha fatal no servidor MCP:", err);
    process.exit(1);
});