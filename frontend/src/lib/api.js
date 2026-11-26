// const BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');

const BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  'https://street-1-fo7f.onrender.com/api/v1'
).replace(/\/$/, '');

export function getToken(){ return localStorage.getItem('styleluxe_admin_token') || ''; }
export function setToken(token){ localStorage.setItem('styleluxe_admin_token', token); }
export function clearToken(){ localStorage.removeItem('styleluxe_admin_token'); }
export async function api(path, options={}){
  const headers = {'Content-Type':'application/json', ...(options.token ? {Authorization:`Bearer ${options.token}`} : {})};
  const response = await fetch(`${BASE}${path}`, {method:options.method || 'GET', headers, ...(options.body ? {body:JSON.stringify(options.body)} : {})});
  let payload;
  try { payload = await response.json(); } catch { payload = {success:false,message:'The server returned an unreadable response.'}; }
  if(!response.ok || payload.success === false){ throw new Error(payload.message || `Request failed (${response.status})`); }
  return payload;
}
