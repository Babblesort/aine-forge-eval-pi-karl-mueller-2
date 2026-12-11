import fs from 'fs';

const filePath = 'packages/coding-agent/src/modes/interactive/interactive-mode.ts';
const content = fs.readFileSync(filePath, 'utf8');
const lines = content.split('\n');

// Find where to add the command check (after /hotkeys)
const commandCheckIdx = lines.findIndex(l => l.includes('if (text === "/hotkeys")'));
const newCommandCheck = `\t\t\tif (text === "/todos") {
\t\t\t\tawait this.handleTodosCommand();
\t\t\t\tthis.editor.setText("");
\t\t\t\treturn;
\t\t\t}`;
lines.splice(commandCheckIdx + 5, 0, newCommandCheck);

// Find where to add the handler method (before handleHotkeysCommand)
const handlerIdx = lines.findIndex(l => l.includes('private handleHotkeysCommand()'));
const newHandler = `
\tprivate async handleTodosCommand(): Promise<void> {
\t\tconst { ensureTool } = await import("../../utils/tools-manager.ts");
\t\tconst rgPath = await ensureTool("rg");
\t\tif (!rgPath) {
\t\t\tthis.showError("ripgrep (rg) is not available. Install it to use /todos.");
\t\t\treturn;
\t\t}

\t\tconst cwd = this.sessionManager.getCwd();
\t\tconst patterns = ["TODO", "FIXME", "XXX", "HACK"];
\t\tconst patternArg = patterns.join("|");

\t\tconst { spawn } = await import("child_process");
\t\tconst { createInterface } = await import("node:readline");

\t\tconst args = [
\t\t\t"--no-heading",
\t\t\t"--line-number",
\t\t\t"--color=never",
\t\t\t"--no-messages",
\t\t\t"-e",
\t\t\tpatternArg,
\t\t\t"--",
\t\t\t".",
\t\t];

\t\tconst child = spawn(rgPath, args, {
\t\t\tcwd,
\t\t\tstdio: ["ignore", "pipe", "pipe"],
\t\t});

\t\tconst rl = createInterface({ input: child.stdout });
\t\tconst results: string[] = [];
\t\tlet stderr = "";

\t\tchild.stderr?.on("data", (chunk) => {
\t\t\tstderr += chunk.toString();
\t\t});

\t\trl.on("line", (line) => {
\t\t\tresults.push(line);
\t\t});

\t\tawait new Promise<void>((resolve) => {
\t\t\tchild.on("close", () => {
\t\t\t\trl.close();
\t\t\t\tresolve();
\t\t\t});
\t\t});

\t\tif (results.length === 0) {
\t\t\tthis.chatContainer.addChild(new Spacer(1));
\t\t\tthis.chatContainer.addChild(new ThemedText(() => theme.fg("dim", "No TODOs found in the codebase."), 1, 0));
\t\t\tthis.ui.requestRender();
\t\t\treturn;
\t\t}

\t\tconst renderTodos = (): string => {
\t\t\tlet output = \`\${theme.bold("TODOs in Codebase")}\\n\\n\`;
\t\t\toutput += \`\${theme.fg("dim", \`Found \${results.length} item\${results.length === 1 ? "" : "s"}\`)}\\n\\n\`;
\t\t\tfor (const line of results) {
\t\t\t\toutput += \`\${line}\\n\`;
\t\t\t}
\t\t\treturn output;
\t\t};

\t\tthis.chatContainer.addChild(new Spacer(1));
\t\tthis.chatContainer.addChild(new ThemedText(renderTodos, 1, 0));
\t\tthis.ui.requestRender();
\t}
`;
lines.splice(handlerIdx, 0, newHandler);

fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
console.log('Updated interactive-mode.ts');
