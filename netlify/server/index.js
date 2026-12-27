// Netlify Server 入口：把现有 Express + ws 服务作为长驻 Node HTTP 服务运行
// 静态文件由 Netlify CDN 先于本服务提供，本服务负责 /config /questions /cloud/* /ws 与 /debug
'use strict';
const path = require('path');
const fs = require('fs');

const DATA = path.join(__dirname, 'data');
const bundle = path.join(DATA, 'bundle.json');
const manifest = path.join(DATA, 'bundle-manifest.json');
const questions = path.join(DATA, 'questions.json');

if (!fs.existsSync(bundle) || !fs.existsSync(manifest) || !fs.existsSync(questions)) {
  throw new Error('Netlify Server 资源缺失：请先运行 npm run build:netlify 生成 netlify/server/data/');
}

process.env.BUNDLE_FILE = bundle;
process.env.BUNDLE_MANIFEST = manifest;
process.env.QUESTIONS_FILE = questions;
process.env.DB_PATH = process.env.DB_PATH || '/tmp/game.sqlite';
process.env.DEBUG_ENABLED = 'false';
process.env.HOST = '0.0.0.0';
process.env.PORT = process.env.PORT || '3000';
process.env.ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || '*';

// 由 Netlify 构建命令或部署环境变量提供；缺失时 server/cloud.js 会直接报错，避免静默密钥不匹配
require('../../server/index.js');

// Netlify Server 配置：包含运行时所需的数据资源
exports.config = {
  path: '/*',
  includedFiles: ['data/**'],
};
