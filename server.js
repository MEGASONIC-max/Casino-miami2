require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const { getPool, query } = require('./db');
const { CasinoProvider, SportsbookProvider, ProviderUnavailableError } = require('./provider');

const app = express();
const isProd = process.env.NODE_ENV === 'production';
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], fontSrc: ["'self'", 'https://fonts.gstatic.com'], scriptSrc: ["'self'"], imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'none'"], upgradeInsecureRequests: isProd ? [] : null } } }));
app.use(cors({ origin: process.env.CORS_ORIGIN || false, credentials: true }));
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  console.warn('SESSION_SECRET is missing or too short. Authenticated routes will not start securely.');
}
app.use(session({
  store: new PgSession({ pool: getPoolSafe(), tableName: 'user_sessions', createTableIfMissing: true }),
  name: 'cm.sid', secret: process.env.SESSION_SECRET || 'development-only-invalid-secret-change-me',
  resave: false, saveUninitialized: false, rolling: true,
  cookie: { httpOnly: true, secure: isProd || process.env.SESSION_COOKIE_SECURE === 'true', sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 }
}));
function getPoolSafe() { try { return getPool(); } catch { return { query: async()=>{ throw new Error('Database unavailable'); }, on:()=>{} }; } }
const authLimiter = rateLimit({ windowMs: 15*60*1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const registerSchema = z.object({ email: z.string().email().max(254).transform(v=>v.trim().toLowerCase()), password: z.string().min(12).max(128).regex(/[a-z]/).regex(/[A-Z]/).regex(/[0-9]/) });
const smtpReady = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD && process.env.SMTP_FROM);
const csrfToken = () => crypto.randomBytes(32).toString('hex');
function requireAuth(req,res,next) { if (!req.session.user) return res.status(401).json({error:'Authentication required'}); next(); }
function requireCsrf(req,res,next) {
  if (['GET','HEAD','OPTIONS'].includes(req.method)) return next();
  const token = req.get('x-csrf-token');
  if (!req.session.csrf || !token || !crypto.timingSafeEqual(Buffer.from(req.session.csrf), Buffer.from(token))) return res.status(403).json({error:'CSRF validation failed'});
  next();
}
app.use('/api', requireCsrf);
app.get('/api/health', (req,res)=>res.json({status:'ok', wageringEnabled:false, moneyMovementEnabled:false, casinoProviderConfigured:Boolean(process.env.CASINO_PROVIDER_API_KEY), sportsbookProviderConfigured:Boolean(process.env.SPORTSBOOK_PROVIDER_API_KEY)}));
app.get('/api/csrf', (req,res)=>{ req.session.csrf=csrfToken(); res.json({csrfToken:req.session.csrf}); });

app.post('/api/auth/register', authLimiter, async (req,res,next)=>{
  try {
    if (!smtpReady()) return res.status(503).json({error:'Registration unavailable: verification email service is not configured.'});
    const parsed=registerSchema.safeParse(req.body); if(!parsed.success) return res.status(400).json({error:'Invalid registration details'});
    const {email,password}=parsed.data;
    const hash=await bcrypt.hash(password,12);
    const result=await query('INSERT INTO users(email,password_hash) VALUES($1,$2) RETURNING id,email',[email,hash]);
    const token=crypto.randomBytes(32).toString('hex'), tokenHash=crypto.createHash('sha256').update(token).digest('hex');
    await query("INSERT INTO email_tokens(user_id,token_hash,purpose,expires_at) VALUES($1,$2,'verify_email',now()+interval '30 minutes')",[result.rows[0].id,tokenHash]);
    const transport=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:process.env.SMTP_SECURE==='true',auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD}});
    const verifyUrl=`${process.env.PUBLIC_ORIGIN}/api/auth/verify?token=${encodeURIComponent(token)}`;
    await transport.sendMail({from:process.env.SMTP_FROM,to:email,subject:'Verify your CasinoMiami account',text:`Verify your email: ${verifyUrl}`});
    res.status(201).json({message:'Account created. Check your email to verify your address.'});
  } catch(e) { if(e.code==='23505') return res.status(409).json({error:'Account already exists'}); next(e); }
});
app.get('/api/auth/verify', async(req,res,next)=>{
  try {
    const token=String(req.query.token||''); if(token.length<32||token.length>200) return res.status(400).send('Invalid verification link');
    const hash=crypto.createHash('sha256').update(token).digest('hex');
    const result=await query("UPDATE email_tokens SET consumed_at=now() WHERE token_hash=$1 AND purpose='verify_email' AND consumed_at IS NULL AND expires_at>now() RETURNING user_id",[hash]);
    if(!result.rowCount) return res.status(400).send('Verification link is invalid or expired');
    await query('UPDATE users SET email_verified_at=now(),updated_at=now() WHERE id=$1',[result.rows[0].user_id]);
    res.send('Email verified. You may now sign in.');
  } catch(e){next(e);}
});
app.post('/api/auth/login', authLimiter, async(req,res,next)=>{
  try {
    const parsed=z.object({email:z.string().email().max(254),password:z.string().min(1).max(128)}).safeParse(req.body);
    if(!parsed.success) return res.status(400).json({error:'Invalid credentials'});
    const email=parsed.data.email.trim().toLowerCase();
    const result=await query('SELECT id,email,password_hash,role,email_verified_at,disabled_at FROM users WHERE email=$1',[email]);
    const user=result.rows[0]; if(!user||!(await bcrypt.compare(parsed.data.password,user.password_hash))||!user.email_verified_at||user.disabled_at) return res.status(401).json({error:'Invalid credentials or account not verified'});
    await new Promise((resolve,reject)=>req.session.regenerate(err=>err?reject(err):resolve()));
    req.session.user={id:user.id,email:user.email,role:user.role}; req.session.csrf=csrfToken();
    res.json({user:{id:user.id,email:user.email,role:user.role},csrfToken:req.session.csrf});
  }catch(e){next(e);}
});
app.post('/api/auth/logout', requireAuth, async(req,res,next)=>{req.session.destroy(err=>err?next(err):res.clearCookie('cm.sid',{httpOnly:true,sameSite:'lax',secure:isProd}).json({message:'Signed out'}));});
app.get('/api/me',requireAuth,(req,res)=>res.json({user:req.session.user,starsBalance:null,accountingStatus:'NOT_CONFIGURED'}));
app.post('/api/auth/password/forgot',authLimiter,(req,res)=>res.status(503).json({error:'Password recovery is unavailable until the email delivery and recovery workflow is configured.'}));
app.post('/api/auth/password/reset',authLimiter,(req,res)=>res.status(503).json({error:'Password recovery is not configured.'}));

app.get('/api/games',async(req,res)=>{try{const games=await new CasinoProvider().listGames();res.json({games});}catch(e){res.status(e.status||503).json({error:'Game catalogue unavailable',code:e.code||'PROVIDER_ERROR'});}});
app.post('/api/games/:gameId/launch',requireAuth,async(req,res)=>{try{const result=await new CasinoProvider().launchGame({userId:req.session.user.id,gameId:req.params.gameId});res.json(result);}catch(e){res.status(e.status||503).json({error:'Game launch unavailable',code:e.code||'PROVIDER_ERROR'});}});
app.get('/api/sports/events',async(req,res)=>{try{res.json({events:await new SportsbookProvider().listEvents()});}catch(e){res.status(e.status||503).json({error:'Sports feed unavailable',code:e.code||'PROVIDER_ERROR'});}});
app.post('/api/sports/bets',requireAuth,(req,res)=>res.status(503).json({error:'Bet placement is disabled pending licensing, Stars accounting and sportsbook integration.'}));
app.get('/api/admin/audit',requireAuth,async(req,res,next)=>{if(req.session.user.role!=='admin')return res.status(403).json({error:'Forbidden'});try{const rows=await query('SELECT id,actor_user_id,action,target_type,target_id,metadata,created_at FROM audit_events ORDER BY id DESC LIMIT 100');res.json({events:rows.rows});}catch(e){next(e);}});
app.use(express.static('.', {index:'index.html', dotfiles:'ignore', extensions:['html']}));
app.use((err,req,res, next)=>{console.error(JSON.stringify({level:'error',message:err.message,code:err.code,method:req.method,path:req.path}));res.status(500).json({error:'Internal server error'});});
const port=Number(process.env.PORT||3000);
if(require.main===module){try{getPool();app.listen(port,()=>console.log(`CasinoMiami listening on ${port}`));}catch(e){console.error('Startup blocked:',e.message);process.exit(1);}}
module.exports=app;
