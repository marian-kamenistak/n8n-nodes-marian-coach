import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

const BASE_URL = 'https://www.marian.coach/mcp';
const HEADERS = { 'x-client': 'n8n', Accept: 'application/json' };

interface OpenApiOperation {
	summary?: string;
	description?: string;
}

interface OpenApiSpec {
	paths?: Record<string, { post?: OpenApiOperation }>;
}

export class MarianCoach implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Marian Coach (Engineering Leadership)',
		name: 'marianCoach',
		icon: { light: 'file:marianCoach.svg', dark: 'file:marianCoach.dark.svg' },
		group: ['transform'],
		version: [1],
		subtitle: '={{$parameter["tool"]}}',
		description:
			'Free engineering-leadership tools by Marian: salary benchmarks, promotion readiness, team health and more. No account needed.',
		defaults: {
			name: 'Marian Coach',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Call Tool',
						value: 'callTool',
						action: 'Call an engineering leadership tool',
						description: 'Call one of the live engineering-leadership tools',
					},
				],
				default: 'callTool',
			},
			{
				displayName: 'Tool Name or ID',
				name: 'tool',
				type: 'options',
				noDataExpression: true,
				typeOptions: { loadOptionsMethod: 'getTools' },
				default: '',
				required: true,
				description:
					'Which tool to call. The list is loaded live from marian.coach, so new tools appear without updating the node. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			{
				displayName: 'Arguments',
				name: 'arguments',
				type: 'json',
				default: '{}',
				description:
					'JSON arguments for the tool. Leave as {} to use defaults. If an argument is wrong, the error message includes the tool input schema.',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add option',
				default: {},
				options: [
					{
						displayName: 'Output',
						name: 'output',
						type: 'options',
						default: 'full',
						options: [
							{
								name: 'Full Response',
								value: 'full',
								description: 'Return tool, data, report_markdown and source',
							},
							{
								name: 'Data Only',
								value: 'data',
								description: 'Return only the typed data object',
							},
							{
								name: 'Report Markdown Only',
								value: 'report',
								description: 'Return report_markdown plus the source link',
							},
						],
					},
				],
			},
		],
	};

	methods = {
		loadOptions: {
			async getTools(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const spec = (await this.helpers.httpRequest({
					method: 'GET',
					url: `${BASE_URL}/openapi.json`,
					headers: HEADERS,
					json: true,
				})) as OpenApiSpec;

				const prefix = '/mcp/api/';
				return Object.entries(spec.paths ?? {})
					.filter(([path, item]) => path.startsWith(prefix) && item.post)
					.map(([path, item]) => ({
						name: item.post?.summary ?? path.slice(prefix.length),
						value: path.slice(prefix.length),
						description: item.post?.description,
					}));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			try {
				const tool = this.getNodeParameter('tool', itemIndex) as string;
				const rawArgs = this.getNodeParameter('arguments', itemIndex, '{}') as string | IDataObject;
				const options = this.getNodeParameter('options', itemIndex, {}) as { output?: string };

				if (!tool) {
					throw new NodeOperationError(this.getNode(), 'Choose a tool', { itemIndex });
				}

				let args: IDataObject;
				try {
					args = typeof rawArgs === 'string' ? JSON.parse(rawArgs || '{}') : rawArgs;
				} catch {
					throw new NodeOperationError(this.getNode(), 'Arguments is not valid JSON', {
						itemIndex,
					});
				}

				const requestOptions: IHttpRequestOptions = {
					method: 'POST',
					url: `${BASE_URL}/api/${encodeURIComponent(tool)}`,
					headers: HEADERS,
					body: args,
					json: true,
					returnFullResponse: true,
					ignoreHttpStatusErrors: true,
				};
				const response = (await this.helpers.httpRequest(requestOptions)) as {
					statusCode: number;
					body: IDataObject;
				};

				if (response.statusCode >= 400) {
					const body = response.body ?? {};
					const message = (body.message as string) ?? (body.error as string) ?? 'Request failed';
					const schema = body.input_schema
						? ` Input schema: ${JSON.stringify(body.input_schema)}`
						: '';
					throw new NodeOperationError(
						this.getNode(),
						`Marian Coach API ${response.statusCode} for "${tool}": ${message}.${schema}`,
						{ itemIndex },
					);
				}

				const result = response.body;
				let json: IDataObject;
				if (options.output === 'data') {
					json = (result.data as IDataObject) ?? {};
				} else if (options.output === 'report') {
					json = { report_markdown: result.report_markdown, source: result.source };
				} else {
					json = result;
				}

				returnData.push({ json, pairedItem: { item: itemIndex } });
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: itemIndex },
					});
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex });
			}
		}

		return [returnData];
	}
}
