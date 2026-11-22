import { Plugin } from "@opencode/plugin";
import { basename } from "node:path";

const allowedNames = new Set([".env.example", ".env.sample"]);
const envPath = String.raw`(?:[^\s'"|;&()]*[\\/])?\.env(?:\.[\w-]+)?`;

const shellWritePatterns = [
  new RegExp(String.raw`(?:^|[^>])>+\|?\s*['"]?(${envPath})['"]?(?=\s|$|[;&|])`),
  new RegExp(String.raw`\btee\b(?:\s+-{1,2}[A-Za-z]+)*\s+['"]?(${envPath})['"]?`),
  new RegExp(
    String.raw`\b(?:sed|perl)\b[^;&|]*?\s-[A-Za-z]*i[A-Za-z]*[^;&|]*?(${envPath})(?=\s|$|[;&|])`,
  ),
  new RegExp(String.raw`\b(?:rm|truncate|shred)\b(?:\s+-{1,2}[A-Za-z]+)*\s+['"]?(${envPath})['"]?`),
  new RegExp(String.raw`\b(?:cp|mv|install|ln)\b[^;&|]*?\s+['"]?(${envPath})['"]?\s*$`),
];

export function isProtectedEnvFile(filePath: string): boolean {
  const name = basename(filePath);
  return (name === ".env" || name.startsWith(".env.")) && !allowedNames.has(name);
}

export function shellWritesEnvFile(command: string): boolean {
  return shellWritePatterns.some((pattern) => {
    const match = pattern.exec(command);
    return match !== null && isProtectedEnvFile(match[1]);
  });
}

function blockedPath(filePath: string): Error {
  return new Error(
    `Blocked: ${filePath} is a local environment file and may hold secrets. ` +
      "Edit .env.example to document new variables instead, or ask the person to change .env themselves.",
  );
}

export default Plugin.define({
  id: "accountable.env-guard",
  async setup(ctx) {
    await ctx.tool.hook("execute.before", (event) => {
      if (event.tool === "edit" || event.tool === "write") {
        const filePath = (event.input as { path?: string }).path;
        if (filePath && isProtectedEnvFile(filePath)) throw blockedPath(filePath);
        return;
      }

      if (event.tool === "shell") {
        const command = (event.input as { command?: string }).command;
        if (command && shellWritesEnvFile(command)) throw blockedPath(".env");
      }
    });
  },
});
