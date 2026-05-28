const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const nodemailer = require('nodemailer');

const DATA_FILE = path.join(__dirname, 'data.json');
function readData(){ try{return JSON.parse(fs.readFileSync(DATA_FILE,'utf8'))}catch(e){return {employees:[],conversations:[],messages:[],sent:[],drafts:[]}} }
function writeData(d){ fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2), 'utf8'); }

const app = express();
app.use(cors());
app.use(bodyParser.json({limit:'5mb'}));
app.use(bodyParser.urlencoded({extended:true}));

// basic GET endpoints
app.get('/api/employees', (req,res)=>{
  const d = readData(); res.json(d.employees);
});

app.get('/api/conversations', (req,res)=>{
  const { employeeId, mailbox } = req.query;
  const d = readData();
  let list = d.conversations.slice();
  if(employeeId) list = list.filter(c=>c.assignedTo===employeeId);
  if(mailbox){ if(mailbox==='inbox') list = list.filter(c=>!c.folder || c.folder==='inbox'); else list = list.filter(c=>c.folder===mailbox); }
  res.json(list);
});

app.get('/api/conversations/:id', (req,res)=>{
  const d = readData(); const conv = d.conversations.find(c=>c.id===req.params.id); if(!conv) return res.status(404).json({error:'not found'}); res.json(conv);
});

app.get('/api/messages', (req,res)=>{
  const { conversationId } = req.query; const d = readData(); let list = d.messages.slice(); if(conversationId) list = list.filter(m=>m.conversationId===conversationId); res.json(list);
});

// history endpoints
app.get('/api/history', (req,res)=>{ const d = readData(); res.json(d.messages); });
app.post('/api/history/seed', (req,res)=>{ const d = readData(); const now = Date.now(); const sample = req.body.sample || [
  { id:'c1', conversationId:'conv-1', sender:'客户', text:'示例消息 A', time: now-1000*60*60*24*3 },
  { id:'c2', conversationId:'conv-1', sender:'支持', text:'示例回复', time: now-1000*60*60*24*2 }
]; d.messages = d.messages.concat(sample); writeData(d); res.json({ok:true}); });
app.delete('/api/history', (req,res)=>{ const d = readData(); d.messages = []; writeData(d); res.json({ok:true}); });

// send/drafts/sent
app.get('/api/sent', (req,res)=>{ const d = readData(); res.json(d.sent); });
app.get('/api/drafts', (req,res)=>{ const d = readData(); res.json(d.drafts); });
app.post('/api/drafts', (req,res)=>{ const d = readData(); const id = 'd'+Date.now(); const item = Object.assign({id, time:Date.now()}, req.body); d.drafts.push(item); writeData(d); res.json(item); });
app.delete('/api/drafts/:id', (req,res)=>{ const d = readData(); d.drafts = d.drafts.filter(x=>x.id!==req.params.id); writeData(d); res.json({ok:true}); });

// create message in conversation
app.post('/api/messages', (req,res)=>{
  const d = readData(); const id = 'm'+Date.now(); const item = { id, conversationId: req.body.conversationId, sender: req.body.sender || '我', text: req.body.text, time: Date.now() };
  d.messages.push(item); writeData(d); res.json(item);
});

// create conversation
app.post('/api/conversations', (req,res)=>{
  const d = readData(); const id = 'conv-'+Date.now(); const conv = { id, from: req.body.from || req.body.to || '(无)', email: (req.body.to||[]).join? (req.body.to.join(', ')) : (req.body.to||''), subject: req.body.subject||'(无主题)', time: Date.now(), excerpt: (req.body.body||'').slice(0,120), assignedTo: req.body.assignedTo || null, folder: req.body.folder || 'inbox' };
  d.conversations.unshift(conv); writeData(d); res.json(conv);
});

// assign conversation to employee
app.put('/api/conversations/:id/assign', (req,res)=>{
  const { employeeId } = req.body; const d = readData(); const c = d.conversations.find(x=>x.id===req.params.id); if(!c) return res.status(404).json({error:'not found'}); c.assignedTo = employeeId; writeData(d); res.json(c);
});

// Send email (optional real SMTP)
async function sendSmtpMail(mail){
  const host = process.env.SMTP_HOST; if(!host) throw new Error('SMTP not configured');
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT?parseInt(process.env.SMTP_PORT):587,
    secure: (process.env.SMTP_SECURE==='true'),
    auth: process.env.SMTP_USER?{ user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }:undefined
  });
  return transporter.sendMail(mail);
}

app.post('/api/send', async (req,res)=>{
  const d = readData(); try{
    const { from, to, subject, body, assignedTo } = req.body;
    // optionally send via SMTP if configured
    if(process.env.SMTP_HOST){ await sendSmtpMail({ from, to: Array.isArray(to)?to.join(', '):to, subject, html: body }); }
    // save to sent
    const id = 's'+Date.now(); const sentItem = { id, from, to, subject, body, time: Date.now() };
    d.sent.push(sentItem);
    // create conversation and message
    const convId = 'conv-'+Date.now(); const conv = { id: convId, from: Array.isArray(to)?to.join(', '):to, email: Array.isArray(to)?to.join(', '):to, subject: subject||'(无主题)', time: Date.now(), excerpt: (body||'').slice(0,120), assignedTo: assignedTo || null, folder: 'sent' };
    d.conversations.unshift(conv);
    d.messages.push({ id:'m'+Date.now(), conversationId: convId, sender: '我', text: body, time: Date.now() });
    writeData(d);
    res.json({ sent: sentItem, conversation: conv });
  }catch(e){ console.error(e); res.status(500).json({ error: e.message }); }
});

// attachment upload stub
app.post('/api/upload', (req,res)=>{
  // For demo: accept base64 or skip
  res.json({ url: '/static/placeholder.png' });
});

const port = process.env.PORT || 3000;
app.listen(port, ()=>console.log('Mock backend listening on', port));
