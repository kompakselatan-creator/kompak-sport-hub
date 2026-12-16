// Optional Cloudflare Turnstile widget, enabled by a public site key at build time.
import {captchaSiteKey} from './api.js';
let loading;
function load(){
 if(window.turnstile)return Promise.resolve(window.turnstile);
 if(!loading)loading=new Promise((ok,no)=>{
  const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
  script.onload=()=>window.turnstile?ok(window.turnstile):no(Error('Turnstile gagal dimuat.'));
  script.onerror=()=>{loading=null;no(Error('Turnstile gagal dimuat. Muat ulang halaman.'));};document.head.append(script);
 });
 return loading;
}
export function mountCaptcha(form){
 if(!captchaSiteKey)return;
 const target=form.querySelector('[data-captcha]');if(!target)return;
 load().then(t=>{
  if(!target.isConnected)return;
  const widget=t.render(target,{sitekey:captchaSiteKey,callback:code=>{target.dataset.token=code;},'expired-callback':()=>{target.dataset.token='';},'error-callback':()=>{target.dataset.token='';}});
  target.dataset.widget=widget;
 }).catch(()=>{target.textContent='Pemeriksaan keamanan gagal dimuat. Muat ulang halaman.';});
}
export function captchaToken(form){
 if(!captchaSiteKey||!form.querySelector('[data-captcha]'))return '';
 const token=form.querySelector('[data-captcha]').dataset.token;
 if(!token)throw Error('Selesaikan pemeriksaan keamanan terlebih dahulu.');
 return token;
}
export function resetCaptcha(form){const target=form.querySelector('[data-captcha]');if(target&&target.dataset.widget){target.dataset.token='';try{window.turnstile.reset(target.dataset.widget);}catch{}}}
export function disposeCaptcha(form){const target=form?.querySelector('[data-captcha]');if(target?.dataset.widget){try{window.turnstile.remove(target.dataset.widget);}catch{}}}
