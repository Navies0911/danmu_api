import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SOURCE_ORDER,
  applyBuildLoonPluginJs,
  applyEnvExample,
  applyEnvsJs,
  applyEnvsTestJs,
  applyForwardWidgetJs,
  applyLoonBundleTestJs,
  applyReadmeMd,
  runForkDefaults,
} from '../../../scripts/apply-fork-defaults.mjs';

const REPO_ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));

test('当前仓库的所有自定义目标文件均满足五个官方源默认配置且无漂移', () => {
  const drifted = runForkDefaults({ rootDir: REPO_ROOT, checkOnly: true });
  assert.deepStrictEqual(drifted, []);
});

test('applyEnvsJs 保留上游字段并支持幂等执行', () => {
  const upstreamSample = [
    '  static resolveSourceOrder() {',
    "    let sourceOrder = this.get('SOURCE_ORDER', 'douban,360,renren,hanjutv', 'string');",
    '    const orderArr = sourceOrder.split(",");',
    "    return orderArr.length > 0 ? orderArr : ['douban', '360', 'renren', 'hanjutv'];",
    '  }',
    "      'SOURCE_ORDER': { category: 'source', type: 'multi-select', options: this.ALLOWED_SOURCES, description: '源排序配置，默认douban,360,renren,hanjutv；添加 local 可搜索已上传的本地弹幕', accessor: 'sourceOrderArr', futureField: true },",
  ].join('\n');

  const first = applyEnvsJs(upstreamSample);
  assert.ok(first.includes(`this.get('SOURCE_ORDER', '${DEFAULT_SOURCE_ORDER}', 'string')`));
  assert.ok(first.includes("['iqiyi', 'youku', 'imgo', 'tencent', 'bilibili']"));
  assert.ok(first.includes("accessor: 'sourceOrderArr', futureField: true"));
  assert.strictEqual(applyEnvsJs(first), first);
});

test('applyEnvsTestJs 仅更新三条默认源断言且幂等', () => {
  const upstreamSample = [
    "    initEnvs({ SOURCE_ORDER: ' dandan , nope , local,,  ' });",
    "    assert.deepStrictEqual(Envs.resolveSourceOrder(), ['dandan', 'local']);",
    "    initEnvs({ SOURCE_ORDER: 'nope,unknown' });",
    "    assert.deepStrictEqual(Envs.resolveSourceOrder(), ['douban', '360', 'renren', 'hanjutv']);",
    '    initEnvs({});',
    "    assert.deepStrictEqual(Envs.resolveSourceOrder(), ['douban', '360', 'renren', 'hanjutv']);",
    "    assert.deepStrictEqual(Globals.envs.sourceOrderArr, ['douban', '360', 'renren', 'hanjutv']);",
  ].join('\n');

  const first = applyEnvsTestJs(upstreamSample);
  assert.ok(first.includes("assert.deepStrictEqual(Envs.resolveSourceOrder(), ['dandan', 'local']);"));
  assert.strictEqual(first.match(/\['iqiyi', 'youku', 'imgo', 'tencent', 'bilibili'\]/g)?.length, 3);
  assert.strictEqual(applyEnvsTestJs(first), first);
});

test('applyReadmeMd 与 applyEnvExample 自动保留上游新增源列表且幂等', () => {
  const readmeSample =
    '| SOURCE_ORDER    | 【可选】源排序，默认是`douban,360,renren,hanjutv`，表示douban数据排在最前；当前可选择的源字段有 `360,future_source,local`。 |';
  const readmeUpdated = applyReadmeMd(readmeSample);
  assert.ok(readmeUpdated.includes(`默认是\`${DEFAULT_SOURCE_ORDER}\``));
  assert.ok(readmeUpdated.includes('360,future_source,local'));
  assert.strictEqual(applyReadmeMd(readmeUpdated), readmeUpdated);

  const envExampleSample = [
    '# ==================== 源排序配置 ====================',
    '',
    '# 数据源查询顺序（可选值：360, future_source, local）',
    '# 默认值：douban,360,renren,hanjutv',
    '# 如需使用某源，请手动添加：SOURCE_ORDER=douban,future_source',
    'SOURCE_ORDER=douban,360,renren,hanjutv',
  ].join('\n');
  const envUpdated = applyEnvExample(envExampleSample);
  assert.ok(envUpdated.includes('# 数据源查询顺序（可选值：360, future_source, local）'));
  assert.ok(envUpdated.includes(`SOURCE_ORDER=${DEFAULT_SOURCE_ORDER}`));
  assert.strictEqual(applyEnvExample(envUpdated), envUpdated);
});

test('applyForwardWidgetJs 更新 sourceOrder 参数且保留其他参数', () => {
  const sample = [
    '    {',
    '      name: "sourceOrder",',
    '      title: "源排序配置，默认\'douban,360,renren,hanjutv\'，可选[\'future_source\']",',
    '      type: "input",',
    '      placeholders: [',
    '        {',
    '          title: "配置1",',
    '          value: "douban,360",',
    '        },',
    '      ],',
    '    },',
    '    {',
    '      name: "otherServer",',
    '      title: "keep",',
    '    },',
  ].join('\n');

  const updated = applyForwardWidgetJs(sample);
  assert.ok(updated.includes(`value: "${DEFAULT_SOURCE_ORDER}"`));
  assert.ok(updated.includes('title: "五个官方源（推荐）"'));
  assert.ok(updated.includes('name: "otherServer"'));
  assert.strictEqual(applyForwardWidgetJs(updated), updated);
});

test('applyBuildLoonPluginJs 与 applyLoonBundleTestJs 更新 Loon 默认源配置且幂等', () => {
  const buildLoonSample = [
    '#!desc=说明；sources 留空=Docker 默认 4 源 douban,360,renren,hanjutv，多开逗号分隔如 bilibili,tencent,iqiyi,youku。',
    '[Argument]',
    'sources = input,"",tag=启用源,desc=留空=Docker默认4源(douban,360,renren,hanjutv);想多开逗号分隔如 bilibili,tencent,iqiyi',
  ].join('\n');

  const buildLoonUpdated = applyBuildLoonPluginJs(buildLoonSample);
  assert.ok(buildLoonUpdated.includes(`sources 留空=Docker 默认 5 源 ${DEFAULT_SOURCE_ORDER}，`));
  assert.ok(buildLoonUpdated.includes(`desc=留空=Docker默认5源(${DEFAULT_SOURCE_ORDER});`));
  assert.strictEqual(applyBuildLoonPluginJs(buildLoonUpdated), buildLoonUpdated);

  const loonTestSample = [
    "  assert.deepStrictEqual(unwrap(freshEnvs.SOURCE_ORDER), ['douban', '360', 'renren', 'hanjutv'],",
    '    `留空应为 Docker 默认 4 源，实际 ${JSON.stringify(freshEnvs.SOURCE_ORDER)}`);',
    "  assert.deepStrictEqual(unwrap(JSON.parse(paramConfig.response.body).envs.SOURCE_ORDER), ['iqiyi', 'tencent']);",
  ].join('\n');

  const loonTestUpdated = applyLoonBundleTestJs(loonTestSample);
  assert.ok(
    loonTestUpdated.includes("assert.deepStrictEqual(unwrap(freshEnvs.SOURCE_ORDER), ['iqiyi', 'youku', 'imgo', 'tencent', 'bilibili'],")
  );
  assert.ok(loonTestUpdated.includes('留空应为 Docker 默认 5 源，实际'));
  assert.ok(loonTestUpdated.includes("['iqiyi', 'tencent']"));
  assert.strictEqual(applyLoonBundleTestJs(loonTestUpdated), loonTestUpdated);
});

test('锚点缺失时显式抛错而非静默跳过', () => {
  assert.throws(() => applyEnvsJs('export class Envs {}'), /Expected exactly 1 match/);
  assert.throws(() => applyReadmeMd('# Empty README'), /Expected exactly 1 match/);
  assert.throws(() => applyEnvExample('TOKEN=87654321'), /Expected exactly 1 match/);
  assert.throws(() => applyForwardWidgetJs('WidgetMetadata = {}'), /Expected exactly 1 match/);
  assert.throws(() => applyBuildLoonPluginJs('#!name=danmu_api'), /Expected exactly 1 match/);
  assert.throws(() => applyLoonBundleTestJs('test("empty", () => {})'), /Expected exactly 1 match/);
});
