// Tcloud Backend - Hetzner Cloud
// Run: npm install then npm start
const express = require('express');
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());

const TOKEN = process.env.HETZNER_TOKEN; // Set in Render -> Environment, NOT in code

app.get('/', (req,res)=>res.send('Tcloud Backend is LIVE ✅'));
app.get('/health', (req,res)=>res.json({status:'ok', hetzner: !!TOKEN}));

app.post('/create-server', async (req,res)=>{
  try{
    const { username, plan, location, os } = req.body;
    if(!TOKEN) return res.json({error:'HETZNER_TOKEN not set in Render'});
    const map = { "512 MB":"cx22", "1 GB":"cx22", "2 GB":"cx22", "4 GB":"cx32", "8 GB":"cx42", "12 GB":"cx52", "16 GB":"cx52", "24 GB":"ccx33", "32 GB":"ccx43", "64 GB":"ccx63" };
    const image = os && os.includes('Debian') ? 'debian-12' : os && os.includes('AlmaLinux') ? 'alma-9' : 'ubuntu-24.04';
    const name = `${(username||'user').replace(/[^a-z0-9-]/gi,'')}-${Date.now()}`.toLowerCase().slice(0,60);

    const r = await fetch('https://api.hetzner.cloud/v1/servers', {
      method:'POST',
      headers:{ Authorization:`Bearer ${TOKEN}`, 'Content-Type':'application/json' },
      body: JSON.stringify({ name, server_type: map[plan]||'cx22', image, location: location||'fsn1', start_after_create:true })
    });
    const j = await r.json();
    if(!j.server){
      // Hetzner error - e.g. no balance, no payment method
      return res.json({error: j.error ? j.error.message : 'Hetzner failed - Check Balance / Card in Hetzner Billing'});
    }
    return res.json({ ip: j.server.public_net.ipv4.ip, password: j.server.root_password, id: j.server.id, status:'Running' });
  }catch(e){ return res.json({error: e.message}); }
});

app.post('/delete-server', async (req,res)=>{
  try{
    const { id } = req.body;
    await fetch(`https://api.hetzner.cloud/v1/servers/${id}`, { method:'DELETE', headers:{ Authorization:`Bearer ${TOKEN}` } });
    res.json({ok:true});
  }catch(e){ res.json({error:e.message}); }
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, ()=>console.log('Tcloud backend live on '+PORT));
