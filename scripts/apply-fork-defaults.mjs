import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_SOURCE_ORDER = 'iqiyi,youku,imgo,tencent,bilibili';
export const DEFAULT_SOURCE_ARRAY_LITERAL = "['iqiyi', 'youku', 'imgo', 'tencent', 'bilibili']";

function detectEol(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function replaceExactlyOnce(text, pattern, replacer, label) {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const globalPattern = new RegExp(pattern.source, flags);
  const matches = [...text.matchAll(globalPattern)];
  if (matches.length !== 1) {
    throw new Error(`[fork-defaults] Expected exactly 1 match for ${label}, found ${matches.length}`);
  }
  return text.replace(pattern, replacer);
}

export function applyEnvsJs(content) {
  let updated = replaceExactlyOnce(
    content,
    /(static resolveSourceOrder\(\) \{[\s\S]*?\n  \})/,
    (methodBlock) => {
      let block = replaceExactlyOnce(
        methodBlock,
        /(\bthis\.get\(\s*['"]SOURCE_ORDER['"]\s*,\s*)(['"])([^'"]*)\2(\s*,\s*['"]string['"]\s*\))/,
        `$1'${DEFAULT_SOURCE_ORDER}'$4`,
        'envs.js resolveSourceOrder default string'
      );
      block = replaceExactlyOnce(
        block,
        /(return orderArr\.length > 0 \? orderArr : )\[[^\]]+\](;)/,
        `$1${DEFAULT_SOURCE_ARRAY_LITERAL}$2`,
        'envs.js resolveSourceOrder fallback array'
      );
      return block;
    },
    'envs.js resolveSourceOrder method'
  );

  updated = replaceExactlyOnce(
    updated,
    /('SOURCE_ORDER'\s*:\s*\{[^\r\n]*description:\s*')(源排序配置，默认)[^；'\r\n]*(；[^\r\n]*)/,
    `$1$2${DEFAULT_SOURCE_ORDER}（爱奇艺、优酷、芒果TV、腾讯视频、哔哩哔哩）$3`,
    'envs.js envVarConfig SOURCE_ORDER description'
  );

  return updated;
}

export function applyEnvsTestJs(content) {
  let updated = replaceExactlyOnce(
    content,
    /(initEnvs\(\{\s*SOURCE_ORDER:\s*'nope,unknown'\s*\}\);\r?\n[ \t]*assert\.deepStrictEqual\(Envs\.resolveSourceOrder\(\),\s*)\[[^\]]+\](\);)/,
    `$1${DEFAULT_SOURCE_ARRAY_LITERAL}$2`,
    'envs.test.js resolveSourceOrder invalid fallback assertion'
  );

  updated = replaceExactlyOnce(
    updated,
    /(initEnvs\(\{\}\);\r?\n[ \t]*assert\.deepStrictEqual\(Envs\.resolveSourceOrder\(\),\s*)\[[^\]]+\](\);)/,
    `$1${DEFAULT_SOURCE_ARRAY_LITERAL}$2`,
    'envs.test.js resolveSourceOrder empty fallback assertion'
  );

  updated = replaceExactlyOnce(
    updated,
    /(assert\.deepStrictEqual\(Globals\.envs\.sourceOrderArr,\s*)\[[^\]]+\](\);)/,
    `$1${DEFAULT_SOURCE_ARRAY_LITERAL}$2`,
    'envs.test.js Globals.init sourceOrderArr assertion'
  );

  return updated;
}

export function applyReadmeMd(content) {
  return replaceExactlyOnce(
    content,
    /^(\| SOURCE_ORDER\s*\|[^\r\n]*)$/m,
    (row) =>
      replaceExactlyOnce(
        row,
        /默认是`[^`]+`[^；]*；当前可选择的源字段有/,
        `默认是\`${DEFAULT_SOURCE_ORDER}\`，仅启用爱奇艺、优酷、芒果TV、腾讯视频、哔哩哔哩五个官方源。部署平台已有此环境变量时，请同步修改为该值；当前可选择的源字段有`,
        'README.md SOURCE_ORDER default text'
      ),
    'README.md SOURCE_ORDER table row'
  );
}

export function applyEnvExample(content) {
  const eol = detectEol(content);
  return replaceExactlyOnce(
    content,
    /(# ==================== 源排序配置 ====================\r?\n\r?\n# 数据源查询顺序[^\r\n]*\r?\n)(?:#[^\r\n]*\r?\n)*SOURCE_ORDER=[^\r\n]*/,
    [
      '$1# 默认值：' + DEFAULT_SOURCE_ORDER,
      '# 仅启用爱奇艺、优酷、芒果TV、腾讯视频、哔哩哔哩五个官方源，按此顺序查询和排序',
      '# 部署平台已有 SOURCE_ORDER 环境变量时，请同步修改为下面的值',
      '# local 表示已上传的本地弹幕，需要时可手动添加；默认不启用',
      `SOURCE_ORDER=${DEFAULT_SOURCE_ORDER}`,
    ].join(eol),
    'config/.env.example SOURCE_ORDER block'
  );
}

export function applyForwardWidgetJs(content) {
  const eol = detectEol(content);
  return replaceExactlyOnce(
    content,
    /^([ \t]*)\{(\r?\n)([ \t]*)name: "sourceOrder",\r?\n[ \t]*title: "[^"\r\n]*",\r?\n[ \t]*type: "input",\r?\n[ \t]*placeholders: \[\r?\n[\s\S]*?\r?\n[ \t]*\],\r?\n[ \t]*\},/m,
    (_, outerIndent, _lineBreak, propIndent) => {
      const unit = propIndent.slice(outerIndent.length) || '  ';
      const itemIndent = `${propIndent}${unit}`;
      const fieldIndent = `${itemIndent}${unit}`;
      return [
        `${outerIndent}{`,
        `${propIndent}name: "sourceOrder",`,
        `${propIndent}title: "源排序配置，默认'${DEFAULT_SOURCE_ORDER}'（爱奇艺、优酷、芒果TV、腾讯视频、哔哩哔哩）",`,
        `${propIndent}type: "input",`,
        `${propIndent}placeholders: [`,
        `${itemIndent}{`,
        `${fieldIndent}title: "五个官方源（推荐）",`,
        `${fieldIndent}value: "${DEFAULT_SOURCE_ORDER}",`,
        `${itemIndent}},`,
        `${propIndent}],`,
        `${outerIndent}},`,
      ].join(eol);
    },
    'forward/forward-widget.js sourceOrder globalParam'
  );
}

export function applyBuildLoonPluginJs(content) {
  let updated = replaceExactlyOnce(
    content,
    /(sources 留空=Docker 默认 )\d+ 源 [^，\r\n]+(，)/,
    `$15 源 ${DEFAULT_SOURCE_ORDER}$2`,
    'build-loon-plugin.js plugin desc default sources'
  );

  updated = replaceExactlyOnce(
    updated,
    /^(sources = input,"",tag=启用源,desc=留空=Docker默认)\d+源\([^)\r\n]+\)(;)/m,
    `$15源(${DEFAULT_SOURCE_ORDER})$2`,
    'build-loon-plugin.js Argument sources desc'
  );

  return updated;
}

export function applyLoonBundleTestJs(content) {
  let updated = replaceExactlyOnce(
    content,
    /(assert\.deepStrictEqual\(\s*unwrap\(freshEnvs\.SOURCE_ORDER\)\s*,\s*)\[[^\]]+\]/,
    `$1${DEFAULT_SOURCE_ARRAY_LITERAL}`,
    'loon-bundle.test.js fresh-install SOURCE_ORDER assertion'
  );

  updated = replaceExactlyOnce(
    updated,
    /(留空应为 Docker 默认 )\d+( 源，实际)/,
    '$15$2',
    'loon-bundle.test.js fresh-install SOURCE_ORDER message'
  );

  return updated;
}

export const FORK_DEFAULT_TARGETS = [
  { path: 'danmu_api/configs/envs.js', transform: applyEnvsJs },
  { path: 'danmu_api/tests/configs/envs.test.js', transform: applyEnvsTestJs },
  { path: 'README.md', transform: applyReadmeMd },
  { path: 'config/.env.example', transform: applyEnvExample },
  { path: 'forward/forward-widget.js', transform: applyForwardWidgetJs },
  { path: 'build-loon-plugin.js', transform: applyBuildLoonPluginJs },
  { path: 'danmu_api/tests/loon-bundle.test.js', transform: applyLoonBundleTestJs },
];

export function runForkDefaults({ rootDir, checkOnly = false }) {
  const changed = [];

  for (const target of FORK_DEFAULT_TARGETS) {
    const filePath = resolve(rootDir, target.path);
    const original = readFileSync(filePath, 'utf8');
    const updated = target.transform(original);
    if (updated !== original) {
      changed.push(target.path);
      if (!checkOnly) {
        writeFileSync(filePath, updated, 'utf8');
      }
    }
  }

  return changed;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const checkOnly = process.argv.includes('--check');
  const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const changed = runForkDefaults({ rootDir, checkOnly });

  if (checkOnly) {
    if (changed.length > 0) {
      console.error(`[fork-defaults] Drift detected in: ${changed.join(', ')}`);
      process.exit(1);
    }
    console.log(`[fork-defaults] Verified all ${FORK_DEFAULT_TARGETS.length} fork customization targets.`);
  } else if (changed.length > 0) {
    console.log(`[fork-defaults] Applied five-official-source defaults to: ${changed.join(', ')}`);
  } else {
    console.log(`[fork-defaults] All ${FORK_DEFAULT_TARGETS.length} fork customization targets are already up to date.`);
  }
}
