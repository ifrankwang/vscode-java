/**
 * E2E test runner for the rust-jdt-ls backend.
 *
 * Set the RUST_JDT_LS_PATH environment variable to the path of the rust-jdt-ls
 * executable before running this script.  When the variable is not set (or the
 * binary does not exist) the runner exits with code 0 so that CI pipelines that
 * do not have rust-jdt-ls available are not broken.
 *
 * Usage:
 *   RUST_JDT_LS_PATH=/path/to/rust-jdt-ls node ./out/test/runtest-rust.js
 *
 * The runner reuses the existing lightweight-mode-suite and standard-mode-suite
 * test suites but injects `java.jdt.ls.serverPath` into the workspace settings
 * so that the extension connects to rust-jdt-ls instead of the bundled Eclipse
 * JDT LS.
 */

import * as path from 'path';
import * as fse from 'fs-extra';
import { runTests } from '@vscode/test-electron';

async function main() {
	const rustJdtLsPath = process.env['RUST_JDT_LS_PATH'];
	if (!rustJdtLsPath) {
		console.log('RUST_JDT_LS_PATH is not set — skipping rust-jdt-ls e2e tests.');
		return;
	}

	if (!fse.existsSync(rustJdtLsPath)) {
		console.log(`rust-jdt-ls binary not found at '${rustJdtLsPath}' — skipping rust-jdt-ls e2e tests.`);
		return;
	}

	const testProjectOriginPath: string = path.join(__dirname, '..', '..', 'test', 'resources', 'projects', 'maven', 'salut');
	const testProjectPath: string = path.join(__dirname, '..', '..', 'test-temp-rust');
	const settingsJsonPath: string = path.join(testProjectPath, '.vscode', 'settings.json');

	try {
		// The folder containing the Extension Manifest package.json
		// Passed to `--extensionDevelopmentPath`
		const extensionDevelopmentPath = path.resolve(__dirname, '../..');
		await fse.copy(testProjectOriginPath, testProjectPath);
		await fse.ensureDir(path.join(testProjectPath, '.vscode'));

		// ── LightWeight mode ────────────────────────────────────────────────────
		console.log('setup settings.json for lightweight mode with rust-jdt-ls...');
		/* eslint-disable @typescript-eslint/naming-convention */
		await fse.writeJSON(settingsJsonPath, {
			"java.server.launchMode": "LightWeight",
			"java.jdt.ls.serverPath": rustJdtLsPath,
		});
		/* eslint-enable @typescript-eslint/naming-convention */

		console.log('running lightweight cases with rust-jdt-ls...');
		await runTests({
			extensionDevelopmentPath,
			extensionTestsPath: path.resolve(__dirname, './lightweight-mode-suite'),
			launchArgs: [
				testProjectPath,
				'--disable-extensions',
				'--disable-workspace-trust'
			]
		});

		// ── Standard mode ───────────────────────────────────────────────────────
		console.log('setup settings.json for standard mode with rust-jdt-ls...');
		/* eslint-disable @typescript-eslint/naming-convention */
		await fse.writeJSON(settingsJsonPath, {
			"java.server.launchMode": "Standard",
			"java.configuration.updateBuildConfiguration": "automatic",
			"java.jdt.ls.serverPath": rustJdtLsPath,
		});
		/* eslint-enable @typescript-eslint/naming-convention */

		console.log('running standard cases with rust-jdt-ls...');
		await runTests({
			extensionDevelopmentPath,
			extensionTestsPath: path.resolve(__dirname, './standard-mode-suite'),
			launchArgs: [
				testProjectPath,
				'--disable-extensions',
				'--disable-workspace-trust'
			]
		});

	} catch (err) {
		console.error(`Failed to run rust-jdt-ls e2e tests: ${err}`);
		process.exit(1);
	} finally {
		await fse.remove(testProjectPath);
	}
}

main();
