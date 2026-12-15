import fs from 'node:fs';
import ts from 'typescript';
import assert from 'node:assert/strict';
const moduleURL=source=>'data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2023}}).outputText).toString('base64');
const accessURL=moduleURL(fs.readFileSync('lib/analytics-access.ts','utf8'));
// Data URLs cannot resolve relative imports. Use the same real Daily Chain
// modules as the aggregate reporting test, including their dependencies.
const gameURL=moduleURL(fs.readFileSync('lib/game.ts','utf8'));
const dailyURL=moduleURL(fs.readFileSync('lib/daily.ts','utf8').replace("from './game'",`from '${gameURL}'`));
const chainURL=moduleURL(fs.readFileSync('lib/daily-analytics.ts','utf8').replace("from './daily'",`from '${dailyURL}'`));
globalThis.__analyticsEnv={FTW_ANALYTICS_OWNER_EMAIL:'owner@example.com'};
globalThis.__analyticsUser=null;
const stub=source=>source.replace("import {env} from 'cloudflare:workers';","const env=globalThis.__analyticsEnv;").replace(/import \{getChatGPTUser\} from '[^']+';/,"const getChatGPTUser=async()=>globalThis.__analyticsUser;").replace(/from '[^']*lib\/analytics-access'/,"from '"+accessURL+"'");
const {GET:check}=await import(moduleURL(stub(fs.readFileSync('app/api/analytics/access/route.ts','utf8'))));
const reportSource=stub(fs.readFileSync('app/api/analytics/route.ts','utf8')).replace("from '../../../lib/daily-analytics'",`from '${chainURL}'`);
const {GET:report}=await import(moduleURL(reportSource));
let r=await check();assert.deepEqual(await r.json(),{owner:false});assert.equal(r.headers.get('cache-control'),'private, no-store');
assert.equal((await report(new Request('https://example.com/api/analytics'))).status,401);
globalThis.__analyticsUser={userId:'other',email:'other@example.com',displayName:'vecaid'};
assert.deepEqual(await (await check()).json(),{owner:false});
assert.equal((await report(new Request('https://example.com/api/analytics'))).status,403);
globalThis.__analyticsUser={userId:'owner',email:'OWNER@example.com'};
assert.deepEqual(await (await check()).json(),{owner:true});
delete globalThis.__analyticsEnv.FTW_ANALYTICS_OWNER_EMAIL;assert.deepEqual(await (await check()).json(),{owner:false});
console.log('PASS: anonymous and non-owner denied, vecaid name alone cannot authorize, verified owner allowed, missing configuration fails closed, access response not cached.');
