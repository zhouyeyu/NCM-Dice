// A mock main window talks only to the offline Swift harness.
const http = require('node:http');
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {WebSocketServer} = require('ws');
const server = http.createServer((request,response) => {
  assert.equal(request.url,'/json/list');
  response.end(JSON.stringify([{type:"page",url:"orpheus://orpheus/app.html?main=1",
    webSocketDebuggerUrl:"ws://127.0.0.1:"+server.address().port+"/devtools/page/mock"}]));
});
const sockets = new WebSocketServer({server});
let reloads = 0;
sockets.on("connection", socket => socket.on("message", data => {
  const {id,method,params} = JSON.parse(data);
  let result = {};
  if (method === "Page.addScriptToEvaluateOnNewDocument") {
    assert.match(params.source,/createShuffle/);
    assert.match(params.source,/function createDiceSettings/);
    assert.match(params.source,/window\.__ncmDice/);
  }
  if (method === "Page.reload") reloads++;
  if (method === "Runtime.evaluate") {
    assert.match(params.expression,/window\.__ncmDice/);
    result.result = {value:reloads ? "ready" : "late"};
  }
  socket.send(JSON.stringify({id,result}));
}));
server.listen(0,"127.0.0.1",()=>{
  spawn("build/smoke",[server.address().port,process.pid],{stdio:"inherit"}).on("exit",code=>{
    sockets.close(); server.close(); assert.equal(code,0); assert.equal(reloads,1);
  });
});
