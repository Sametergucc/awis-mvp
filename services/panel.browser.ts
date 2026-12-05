import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
async function launchBrowser(){
 const channels=process.env.BROWSER_CHANNEL?[process.env.BROWSER_CHANNEL]:['chrome','msedge',undefined];
 let lastError:unknown;
 for(const channel of channels){
  try{return await chromium.launch({...(channel?{channel}:{}),headless:true});}
  catch(error){lastError=error;}
 }
 throw lastError;
}
const browser=await launchBrowser();
try{
 for(const width of [1280,390]){
  const page=await browser.newPage({viewport:{width,height:850}});
  page.on('pageerror',e=>console.error(e.message));
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  async function click(name:string){await button(name).first().click({timeout:18000});}
  try{
   await page.goto(process.env.PANEL_URL||'http://127.0.0.1:5175/?app');
   await click('Yerel test cüzdanını kullan');
   await click('Rotaları karşılaştır');
   await click('Harcama iznini imzala');
   await click('Tahsisi imzala');
   await button('Havuza yatır').first().waitFor();
   await page.reload();
   await click('Yerel test cüzdanını kullan');
   await click('Havuza yatır');
   await page.getByText(/^Havuzda · 300 TEST$/).waitFor();
   await click('Kaynağa geri çağır');
   await click('Cüzdana çek');
   await page.waitForFunction(()=>document.querySelector('.metrics b')?.textContent==='1000 TEST');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log(width+'px: yatırma, yeniden yükleme, havuz ve tam çekim geçti');
  }catch(e){console.error((await page.locator('body').innerText()).slice(0,1600));throw e;}
  await page.close();
 }
}finally{await browser.close();}
