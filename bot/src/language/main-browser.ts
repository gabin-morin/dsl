import { DocumentState, EmptyFileSystem, URI } from 'langium';
import { startLanguageServer } from 'langium/lsp';
import { BrowserMessageReader, BrowserMessageWriter, createConnection } from 'vscode-languageserver/browser.js';
import { createSbotServices } from './sbot-module.js';
import { Interpreter, SceneRobot } from '../semantics/interpreter.js';
import * as AST from '../semantics/sbot-visitor.js';
import { BaseScene, Scene } from '../web/simulator/scene.js';

declare const self: DedicatedWorkerGlobalScope;

const messageReader = new BrowserMessageReader(self);
const messageWriter = new BrowserMessageWriter(self);

const connection = createConnection(messageReader, messageWriter);

const { shared } = createSbotServices({ connection, ...EmptyFileSystem });

startLanguageServer(shared);

function getModelFromUri(uri: string): AST.Program | undefined {
    const document = shared.workspace.LangiumDocuments.getDocument(URI.parse(uri));
    if (document && document.diagnostics === undefined || document?.diagnostics?.filter((i) => i.severity === 1).length === 0) {
        return document.parseResult.value as unknown as AST.Program;
    }
    return undefined;
}

function getErrors(uri: string): string[] {
    const document = shared.workspace.LangiumDocuments.getDocument(URI.parse(uri));
    return (document?.diagnostics ?? [])
        .filter(d => d.severity === 1)
        .map(d => `line ${d.range.start.line + 1}: ${d.message}`);
}

function serializeScene(scene: Scene) {
    const vector = (v: { x: number, y: number }) => ({ x: v.x, y: v.y });
    return {
        size: vector(scene.size),
        time: scene.time,
        entities: scene.entities.map(e => ({ type: e.type, pos: vector(e.pos), size: vector(e.size) })),
        robot: { pos: vector(scene.robot.pos), size: vector(scene.robot.size), rad: scene.robot.rad, speed: scene.robot.speed },
        timestamps: scene.timestamps.map(t => ({ time: t.time, pos: vector(t.pos), size: vector(t.size), rad: t.rad }))
    };
}

connection.onNotification('custom/execute', async (uri: string) => {
    const scene = new BaseScene();
    const robot = new SceneRobot(scene);
    let errors: string[] = [];

    try {
        await shared.workspace.DocumentBuilder.waitUntil(DocumentState.Validated, URI.parse(uri));
        const program = getModelFromUri(uri);
        if (program) {
            const interpreter = new Interpreter(robot);
            interpreter.run(program);
            if (interpreter.stopReason) {
                robot.log.push(interpreter.stopReason);
            }
        } else {
            errors = getErrors(uri);
            if (errors.length === 0) {
                errors = [`Document ${uri} not found.`];
            }
        }
    } catch (e) {
        errors = [e instanceof Error ? e.message : String(e)];
    }

    connection.sendNotification('custom/simulation', {
        ok: errors.length === 0,
        scene: serializeScene(scene),
        log: robot.log,
        errors
    });
});
