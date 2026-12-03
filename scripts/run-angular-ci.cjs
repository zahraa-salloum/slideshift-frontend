const { default: runAngular } = require('@angular/cli');

async function main() {
  let status;
  try {
    status = (await runAngular({ cliArgs: process.argv.slice(2) })) ?? process.exitCode ?? 0;
  } catch (error) {
    console.error(error);
    status = 1;
  }

  // Angular can finish while build or test worker handles are still open.
  const drain = (stream) => new Promise((resolve) => stream.write('', resolve));
  await Promise.all([drain(process.stdout), drain(process.stderr)]);
  process.exit(status);
}

void main();
