import { createServer } from 'vite';
import { resolve } from 'node:path';
import { createLocal } from './app.cjs';

const port=Number(process.env.PREVIEW_PORT||4173);
const origin='http://127.0.0.1:'+port;
process.env.ASSIGNMENT_ORIGIN=origin;
delete process.env.CLIENT_BASE_PATH;
const api=await createLocal({seed:true,persist:process.env.PREVIEW_TEMP!=='1'});
const shim=resolve('local/platform.tsx');
const preview=await createServer({
  configFile:false, envDir:false,
  publicDir:'client/public',
  server:{host:'127.0.0.1',port,strictPort:true,proxy:{'/api':api.url},fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.local/**']}},
  resolve:{alias:[
    {find:/^@lark-apaas\/client-toolkit\/(components\/[^/]+|utils\/getAxiosForBackend)$/,replacement:shim},
    {find:/^@client\/src\/components\/business-ui\/user-(display|select)$/,replacement:shim},
    ...Object.entries({'@client':'client','@shared':'shared','@':'client/src'}).map(([find,rel])=>({find,replacement:resolve(rel)})),
  ]},
  define:{'process.env.CLIENT_BASE_PATH':JSON.stringify('/')},
  plugins:[{name:'preview-index',configureServer(server){
    server.middlewares.use((req,res,next)=>{
      if(req.url==='/demo-form'){
        res.setHeader('Content-Type','text/html;charset=utf-8');
        return res.end('<title>外部填报示例</title><main style="max-width:520px;margin:15vh auto;font:18px system-ui;color:#17233e"><h2>外部填报示例</h2><p>这里模拟第三方表单。关闭本页后，回到作业中心点击「已填报」。</p><button style="padding:12px" onclick="window.close()">返回作业</button></main>');
      }
      if(req.method==='GET'&&!req.url.startsWith('/api/')&&req.headers.accept?.includes('text/html'))req.url='/client/index.html';
      next();
    });
  },transformIndexHtml(html){return html.replace('{{{__platform__}}}','{}');}}],
});
await preview.listen();
const timer=setInterval(()=>api.reminders.tick().catch(console.error),5000);
process.send?.({origin});
console.log('作业中心已启动，使用模拟账号与消息。打开 '+origin);
for(const signal of ['SIGINT','SIGTERM']) process.once(signal,async()=>{
 clearInterval(timer);await preview.close();await api.close();process.exit(0);
});
