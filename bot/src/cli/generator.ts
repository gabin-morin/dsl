import type { Program } from '../language/generated/ast.js';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { extractDestinationAndName } from './cli-util.js';

import { isProgram } from '../semantics/sbot-visitor.js';
import { Compiler } from '../semantics/compiler.js';

export function generateJavaScript(
    program: Program,
    filePath: string,
    destination: string | undefined
): string {

    const data = extractDestinationAndName(filePath, destination);

    const generatedFilePath =
        `${path.join(data.destination, data.name)}.ino`;

    if (!isProgram(program)) {
        throw new Error("Program does not have an accept method");
    }

    // Création du visiteur de compilation
    const visitor = new Compiler();

    // Parcours de l'AST et génération du JavaScript
    const code = program.accept(visitor);

    if (!fs.existsSync(data.destination)) {
        fs.mkdirSync(data.destination, { recursive: true });
    }

    fs.writeFileSync(generatedFilePath, code);

    return generatedFilePath;
}