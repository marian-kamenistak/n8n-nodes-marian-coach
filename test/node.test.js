// Live test: loadOptions + one real execute against https://www.marian.coach/mcp
const assert = require('node:assert');
const { MarianCoach } = require('../dist/nodes/MarianCoach/MarianCoach.node.js');

async function httpRequest(opts) {
	const res = await fetch(opts.url, {
		method: opts.method,
		headers: { ...opts.headers, ...(opts.body ? { 'content-type': 'application/json' } : {}) },
		body: opts.body ? JSON.stringify(opts.body) : undefined,
	});
	const body = await res.json();
	return opts.returnFullResponse ? { statusCode: res.status, body } : body;
}

(async () => {
	const node = new MarianCoach();
	const helpers = { httpRequest };

	const tools = await node.methods.loadOptions.getTools.call({ helpers });
	assert(tools.length >= 9, `expected >= 9 tools, got ${tools.length}`);
	assert(tools.some((t) => t.value === 'get_first_time_manager_guidance'));
	console.log(`loadOptions: ${tools.length} tools`);

	const params = (output) => ({
		tool: 'get_first_time_manager_guidance',
		arguments: '{}',
		options: output ? { output } : {},
	});
	const run = async (p) =>
		node.execute.call({
			getInputData: () => [{ json: {} }],
			getNodeParameter: (n, _i, d) => (n in p ? p[n] : d),
			getNode: () => ({ name: 'Marian Coach' }),
			continueOnFail: () => false,
			helpers,
		});

	const [[full]] = await run(params());
	assert(full.json.source, 'source missing');
	assert(full.json.tool === 'get_first_time_manager_guidance');
	assert(typeof full.json.report_markdown === 'string');
	console.log('execute full: source =', full.json.source);

	const [[report]] = await run(params('report'));
	assert(report.json.source && report.json.report_markdown && !report.json.data);
	const [[data]] = await run(params('data'));
	assert(!data.json.source);
	console.log('execute report/data: ok');
	console.log('PASS');
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
