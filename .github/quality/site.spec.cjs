const {test,expect}=require('@playwright/test');
const {AxeBuilder}=require('@axe-core/playwright');
const {PNG}=require('pngjs');
const routes=['/','/o-zavode/','/kontakty/','/potolki/reechnye/','/potolki/kassetnye/clip-in/','/spasibo/','/chistye-pomeshcheniya/dveri/','/potolki/armstrong-t24/','/maf/skulptury/','/obekty/','/servis/faq/'];
for (const route of ['/chistye-pomeshcheniya/', '/chistye-pomeshcheniya/sendvich-paneli/', '/maf/skulptury/',
  '/chistye-pomeshcheniya/gml-paneli/', '/potolki/grilyato/yacheyka-50/', '/steny-i-kolonny/liftovye-portaly/']) {
  test(`product hero uses the catalogue grid on ${route}`, async ({page}) => {
    await page.goto('http://127.0.0.1:8765' + route);
    const hero = page.locator('main section').first();
    const frame = await page.locator('main .container').first().evaluate(el => {
      const bounds = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return [bounds.left + parseFloat(style.paddingLeft), bounds.right - parseFloat(style.paddingRight)];
    });
    for (const copy of [hero.locator('h1'), hero.locator('.lead')]) {
      await expect(copy).toBeVisible();
      await expect(copy.locator('br')).toHaveCount(0);
      const box = await copy.boundingBox();
      expect(Math.abs(box.x - frame[0])).toBeLessThanOrEqual(1);
      expect(Math.abs(box.x + box.width - frame[1])).toBeLessThanOrEqual(1);
    }
  });
}
test('home delivery follows projects and the hero opens the enquiry dialog',async({page})=>{
  await page.goto('http://127.0.0.1:8765/');
  await expect(page.locator('#obekty + #napravleniya + #zavod + #dostavka')).toBeAttached();
  await expect(page.locator('#poryadok-raboty form')).toHaveCount(0);
  for (const path of ['/dveri/', '/mebel/', '/kamen/', '/ograzhdeniya/', '/izdeliya-iz-metalla-po-chertezham/']) {
    await expect(page.locator('a[href="' + path + '"]')).toHaveCount(0);
  }
  await page.locator('main .cover').getByRole('link', { name: 'Посчитать проект', exact: true }).click();
  const modal = page.getByRole('dialog', {name:'Посчитать проект'});
  await expect(modal.locator('[data-lead-contact]')).toBeVisible();
  await expect(page).toHaveURL('http://127.0.0.1:8765/');
  await page.keyboard.press('Escape');
  await expect(page.locator('main .cover [data-project-enquiry]')).toBeFocused();
});

for (const viewport of [{width: 1280, height: 720}, {width: 320, height: 568}]) {
  test(`all eight home category icons fit the first screen at ${viewport.width}×${viewport.height}`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => sessionStorage.setItem('nzmo-cookie-no', '1'));
    await page.goto('http://127.0.0.1:8765/');
    const categories = page.getByRole('navigation', {name: 'Категории продукции НЗМО'});
    const icons = categories.locator('img');
    await expect(icons).toHaveCount(8);
    await expect.poll(() => icons.evaluateAll(images => images.every(image => {
      const rect = image.getBoundingClientRect();
      return image.complete && image.naturalWidth > 0 && rect.top >= 0 && rect.bottom <= innerHeight;
    }))).toBe(true);
    await expect(page.locator('.home-intro + #obekty')).toBeAttached();
  });
}

test('scrolling under a stationary mouse does not raise homepage category icons', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 720});
  await page.emulateMedia({reducedMotion: 'no-preference'});
  await page.addInitScript(() => sessionStorage.setItem('nzmo-cookie-no', '1'));
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(() => document.fonts.ready);
  const link = page.getByRole('navigation', {name: 'Категории продукции НЗМО'}).getByRole('link', {name: 'МАФ'});
  const icon = link.locator('img');
  const position = () => link.evaluate(node => node.getBoundingClientRect().top + window.scrollY);
  const initialTop = await position();
  const box = await link.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y - 8);
  await page.mouse.wheel(0, 40);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(40);
  await expect(icon).toHaveCSS('transform', 'none');
  expect(await position()).toBeCloseTo(initialTop, 0);

  await link.hover();
  await expect(icon).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -3)');
  await page.mouse.wheel(0, 24);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(64);
  await expect(icon).toHaveCSS('transform', 'none');
  expect(await position()).toBeCloseTo(initialTop, 0);
});

test('cleanroom mounting topic and optional files stay separate from a general quote', async ({page}) => {
  await page.addInitScript(() => sessionStorage.setItem('nzmo-cookie-no', '1'));
  await page.goto('http://127.0.0.1:8765/chistye-pomeshcheniya/proektirovanie-i-montazh/');
  const mount=page.getByRole('button',{name:'Обсудить монтаж',exact:true});
  await mount.scrollIntoViewIfNeeded();
  await mount.click();
  const form = page.locator('dialog[open] form[data-lead-v2]');
  await expect(form.locator('[name=config]')).toHaveValue('Монтаж под проект');
  await form.locator('summary').click();
  await expect(form.locator('[data-file-drop]')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('main .cover').getByRole('link', {name: 'Посчитать проект', exact: true}).click();
  await expect(form).toHaveAttribute('data-lead', 'quote');
  await expect(form.locator('[name=config]')).toHaveValue(/Проектирование и монтаж чистых помещений/);
});

test('the sample request opens a separate form with the sample topic', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.addInitScript(() => sessionStorage.setItem('nzmo-cookie-no', '1'));
  await page.goto('http://127.0.0.1:8765/o-zavode/materialy-i-pokrytiya/');
  const opener = page.locator('#obraztsy').getByRole('button', {name: 'Запросить образцы'});
  await opener.click();
  const dialog = page.getByRole('dialog', {name: 'Запросить образцы'});
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('textbox', {name: 'Телефон или email'})).toBeFocused();
  await expect(dialog.locator('[name=config]')).toHaveValue('Образцы продукции');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await dialog.locator('[name=contact]').fill('samples@example.com');
  await dialog.locator('[name=agree]').check();
  await dialog.getByRole('button', {name: 'Запросить образцы'}).click();
  await expect(page).toHaveURL(/\/spasibo\/$/);
  const draft = await page.evaluate(() => JSON.parse(sessionStorage.getItem('nzmo_lead_v2')));
  expect(draft.payload).toMatchObject({kind: 'sample', config: 'Образцы продукции'});
});

test('home factory cards switch by mouse hover, keyboard and mobile tap', async ({page, browser}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await page.addInitScript(() => sessionStorage.setItem('nzmo-cookie-no', '1'));
  await page.goto('http://127.0.0.1:8765/#zavod');
  const factory = page.locator('#zavod');
  const tabs = factory.getByRole('tab');
  await expect(tabs).toHaveCount(5);
  await expect(factory.getByRole('tabpanel')).toContainText('Производственный цех');
  await factory.getByRole('tab', {name: 'Гибка'}).hover({position: {x: 16, y: 90}});
  await expect(factory.getByRole('tabpanel')).toContainText('Гибка металла');
  await factory.getByRole('tab', {name: 'Гибка'}).press('ArrowRight');
  await expect(factory.getByRole('tab', {name: 'Сварка'})).toBeFocused();
  await expect(factory.getByRole('tabpanel')).toContainText('Сварка и сборка');
  const phone = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true});
  try {
    await phone.addInitScript(() => sessionStorage.setItem('nzmo-cookie-no', '1'));
    await phone.goto('http://127.0.0.1:8765/#zavod');
    const mobileFactory = phone.locator('#zavod');
    await mobileFactory.getByRole('tab', {name: 'Окраска'}).tap();
    const current = mobileFactory.getByRole('tabpanel');
    await expect(current).toHaveCount(1);
    await expect(current).toContainText('Порошковая окраска');
    await expect.poll(() => current.locator('img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  } finally {
    await phone.close();
  }
});

test('partner role opens in a dialog and follows the enquiry', async ({page}) => {
  await page.goto('http://127.0.0.1:8765/partneram/');
  const trigger = page.locator('[data-partner-open="partner-engineer"]');
  const dialog = page.locator('#partner-engineer');
  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole('button', {name: 'Отправить заявку', exact: true}).click();
  await expect(page).toHaveURL(/\/partneram\/$/);
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('dialog[open] input[name=config]')).toHaveValue('Сотрудничество — Проектным организациям');
  await expect(page.locator('dialog[open] [data-lead-contact]')).toBeFocused();
});
test('MAF photos open in a dialog and return keyboard focus',async({page})=>{
  await page.goto('http://127.0.0.1:8765/maf/skulptury/');
  const trigger=page.locator('#proizvodstvo [data-maf-photo]').first();
  await trigger.click();
  const dialog=page.locator('[data-maf-dialog]');
  await expect(dialog).toBeVisible();
  await expect.poll(()=>dialog.locator('img').evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});
test('MAF gallery only browses project photos and shares the product layout',async({page})=>{
  await page.goto('http://127.0.0.1:8765/maf/');
  await expect(page).toHaveURL(/\/maf\/skulptury\/$/);
  await expect(page.locator('.cover.cover--page h1')).toBeVisible();
  await expect(page.locator('#izdeliya .k3__card')).toHaveCount(4);
  await expect(page.locator('#raboty [data-stage-thumb]')).toHaveCount(20);
  await expect(page.locator('#raboty + #dostavka .maf-delivery__offer')).toBeVisible();
  await expect(page.locator('a[href="/maf/gorodskaya-mebel/"]')).toHaveCount(0);
  await expect(page.locator('#dostavka')).toContainText('0 ₽');
  const gallery = page.locator('#raboty');
  await expect(gallery.locator('a, button:not([data-stage-thumb],[data-stage-prev],[data-stage-next])')).toHaveCount(0);
  await gallery.getByRole('button', {name:'Предыдущий объект'}).click();
  await expect(gallery.locator('[data-stage-count]')).toHaveText('20 / 20');
  await gallery.getByRole('button', {name:'Следующий объект'}).click();
  await expect(gallery.locator('[data-stage-count]')).toHaveText('1 / 20');
  await gallery.locator('[data-stage]').press('ArrowRight');
  await expect(gallery.locator('[data-stage-title]')).toHaveText('Фонтан с «Геометкой»');
  await gallery.locator('[data-stage-thumb]').first().click();
  await expect(gallery.locator('[data-stage-count]')).toHaveText('1 / 20');
});
test('product pages share delivery reviews enquiry FAQ order',async()=>{
  const fs=require('node:fs'),path=require('node:path');
  for(const file of require('./product-routes.json')){
    const html=fs.readFileSync(path.resolve(__dirname,'../..',file),'utf8');
    const sections=[...html.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/g)].map(m=>m[0]);
    const delivery=sections.findIndex(s=>/^<section[^>]*id="dostavka"/.test(s));
    const calc=sections.findIndex(s=>/^<section[^>]*id="kalkulyator"/.test(s));
    expect(delivery,file).toBeGreaterThan(-1);
    if(calc>=0){const numbered=sections.filter(s=>/<span class="n">[0-9]+<\/span>/.test(s));expect(numbered[1],file).toMatch(/^<section[^>]*id="kalkulyator"/);}
    const projects=sections.map((s,i)=>({s,i})).filter(({s})=>/class="[^"]*\bobjects\b/.test(s.split('>')[0]) || /^<section[^>]*id="raboty"/.test(s) || /\sdata-case(?=[\s=>])/.test(s) || (/class="photos"/.test(s) && /(?:На объектах|Объекты|Наши проекты)/.test(s))).map(x=>x.i);
    expect(projects.length,file).toBeLessThanOrEqual(1);
    expect(html,file).not.toMatch(/<h2[^>]*>Объекты с этой системой<\/h2>/);
    expect(html,file).not.toMatch(/<span class="l">(?:Состав|Характеристики)<\/span>/);
    if(projects.length){
      if(file==='fasady/index.html')expect(sections[projects[0]+1],file).toContain('id="komplektuyushchie"');
      expect(delivery,file).toBe(projects.at(-1)+(file==='fasady/index.html'?2:1));
    }
    const rev=sections.findIndex(s=>s.includes('data-review-gallery'));
    const contact=sections.findIndex(s=>/^<section[^>]*id="cta"/.test(s));
    expect(rev,file).toBeGreaterThanOrEqual(0);
    const engineering=file.includes('proektirovanie-i-montazh');
    if(engineering){
      expect(contact,file).toBeGreaterThan(0);
      expect(sections[contact+1],file).toMatch(/^<section[^>]*id="proekty"/);
    }else expect(contact,file).toBe(rev+1);
    const faq=sections.findIndex(s=>/^<section[^>]*id="faq"/.test(s));
    if(faq>=0){expect(faq,file).toBe(engineering ? rev+1 : rev+2);expect(faq,file).toBe(sections.length-1);}
    expect(html,file).not.toContain('data-reco="complement"');
    expect(html,file).not.toContain('тому же, по которому менеджеры готовят КП');
  }
});
for(const route of ['/potolki/reechnye/','/potolki/grilyato/','/potolki/armstrong-t24/']) test('moved calculator still recalculates '+route,async({page})=>{
  await page.goto('http://127.0.0.1:8765'+route);
  const calc=page.locator('#kalkulyator');
  const before=await calc.innerText();
  await calc.locator('input[type=number]').first().fill('200');
  await expect.poll(()=>calc.innerText()).not.toBe(before);
  await expect(page.locator('#dostavka')).toBeAttached();
});
test('every enquiry uses the approved outer layout and preserves its fields',async()=>{
  const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..');
  let count=0;
  function crawl(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.name.startsWith('.')||e.name==='node_modules'?[]:e.isDirectory()?crawl(path.join(dir,e.name)):e.name==='index.html'?[path.join(dir,e.name)]:[]);}
  for(const file of crawl(root)){
    const html=fs.readFileSync(file,'utf8');
    for(const section of html.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/g)){
      if(!section[0].includes('data-lead-v2')) continue;
      count++;
      if(section[0].includes('id="certificate-enquiry"')){
        expect(section[0],file).toContain('data-enquiry-form="certificate-enquiry"');
      }else if(section[0].includes('rail-project-contact') || section[0].includes('maf-contact')){
        expect(section[0],file).toMatch(/^<section[^>]*id="cta"/);
        const target=section[0].match(/data-enquiry-form="([^"]+)"/);
        expect(target,file).toBeTruthy();
        expect(section[0].match(/<form[^>]+>/)?.[0],file).toContain('id="'+target[1]+'"');
      }else{
        expect(section[0],file).toMatch(/^<section[^>]*class="[^"]*\bcta2\b/);
        expect(section[0],file).toContain('cta2__in');
        if(!/servis[\\/](faq|garantiya-i-kachestvo)[\\/]/.test(file)) expect(section[0],file).toContain('cta2__acc');
      }
      expect(section[0],file).toContain('data-lead-contact');
      expect(section[0],file).toContain('data-lead-submit');
      expect(section[0],file).toContain('cta2__form');
      expect(section[0],file).toContain('data-file-drop');
      expect(section[0],file).not.toContain('Что будет после заявки');
    }
  }
  expect(count).toBe(108);
});
test('cleanroom doors expose variants, project photos and one configured enquiry',async({page})=>{
  await page.goto('http://127.0.0.1:8765/chistye-pomeshcheniya/dveri/');
  await expect(page.locator('main form[data-lead-v2]')).toHaveCount(1);
  await expect(page.locator('#tipy .k3__card')).toHaveCount(3);
  await expect(page.locator('[data-kd="kd-dver-odna"] img')).toHaveAttribute('src', '/img/ngu-cleanroom-dver-s-oknom-800.webp');
  await expect(page.locator('#proekty + #dostavka')).toBeAttached();
  await page.locator('[data-stage-next]').click();
  await expect(page.locator('[data-stage-count]')).toHaveText('2 / 4');
  await expect(page.locator('[data-stage-spec]')).toHaveText('Одностворчатая дверь с прямоугольным смотровым окном');
  await page.locator('[data-kd="kd-dver-otkat"]').click();
  const detail=page.locator('dialog[open]');
  await expect(detail.getByRole('heading')).toHaveText('Раздвижная');
  await detail.locator('[data-kd-cta]').click();
  const enquiry = page.getByRole('dialog', {name:'Рассчитать проект'});
  await expect(enquiry.locator('[name=config]')).toHaveValue(/Двери.*раздвижная/i);
  await expect(enquiry.locator('[data-lead-contact]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(detail.getByRole('heading')).toHaveText('Раздвижная');
});
test('retired product routes return 404 and cleanroom doors remain available', async ({request}) => {
  for (const url of ['/ograzhdeniya/zabory-zhalyuzi/', '/mebel/', '/kamen/', '/dveri/', '/izdeliya-iz-metalla-po-chertezham/']) {
    const response = await request.get('http://127.0.0.1:8765' + url);
    expect(response.status()).toBe(404);
  }
  expect((await request.get('http://127.0.0.1:8765/chistye-pomeshcheniya/dveri/')).status()).toBe(200);
});
if(process.env.FULL_AUDIT==='1'){
  const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..');
  function crawl(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.name.startsWith('.')||e.name==='node_modules'?[]:e.isDirectory()?crawl(path.join(dir,e.name)):e.name==='index.html'?[path.join(dir,e.name)]:[]);}
  const redirects = new Set(require('../../vercel.json').redirects.map(rule => rule.source.replace(/\/$/, '')));
  for(const file of crawl(root)){
    const url='/'+path.relative(root,path.dirname(file)).split(path.sep).filter(Boolean).join('/');
    if (redirects.has(url)) continue;
    test('full audit '+url,async({page},info)=>{
      await page.setViewportSize({width:390,height:844});
      await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')||r.request().url().startsWith('data:')?r.continue():r.abort());
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await prepare(page,'http://127.0.0.1:8765'+url+'/');
      const axe=await new AxeBuilder({page}).analyze();
      const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,broken:[...document.images].filter(i=>!(i.closest('dialog:not([open])')&&!i.getAttribute('src'))&&!i.naturalWidth).map(i=>i.getAttribute('src'))}));
      await info.attach('full-audit',{body:Buffer.from(JSON.stringify({url,errors,...geometry,violations:axe.violations},null,2)),contentType:'application/json'});
      const crumbs = page.locator('main .page-head .crumbs li').first();
      if (await crumbs.count()) {
        const gap = await crumbs.evaluate(item => item.getBoundingClientRect().top - document.querySelector('header.header').getBoundingClientRect().bottom);
        expect.soft(gap, 'space between header and breadcrumbs').toBeGreaterThanOrEqual(18);
      }
      expect.soft(geometry.overflow, 'horizontal overflow').toBe(false);
      expect.soft(geometry.broken, 'broken images').toEqual([]);
      expect.soft(errors, 'JS runtime errors').toEqual([]);
      expect.soft(axe.violations, 'accessibility violations').toEqual([]);
    });
  }
}
async function prepare(page,url){
  await page.goto(url,{waitUntil:'load'});
  await page.evaluate(async()=>{await document.fonts.ready;document.querySelectorAll('img').forEach(i=>i.loading='eager');await Promise.allSettled([...document.images].map(i=>i.decode()));});
}
for(const width of [320,390,768,1440]) for(const route of routes) test(`${width} ${route}`,async({page},info)=>{
  await page.setViewportSize({width,height:900});
  // No CRM submissions or external analytics; test only the local build.
  await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')||r.request().url().startsWith('data:')?r.continue():r.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await prepare(page,'http://127.0.0.1:8765'+route);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
  const broken=await page.locator('img').evaluateAll(xs=>xs.filter(x=>!(x.closest('dialog:not([open])')&&!x.getAttribute('src'))&&(!x.complete||!x.naturalWidth)).map(x=>x.getAttribute('src')));
  const current=await page.screenshot({fullPage:true,animations:'disabled',mask:[page.locator('iframe')]});
  await info.attach('current',{body:current,contentType:'image/png'});
  const axe=await new AxeBuilder({page}).analyze();
  await info.attach('accessibility',{body:Buffer.from(JSON.stringify(axe.violations,null,2)),contentType:'application/json'});
  await prepare(page,'http://127.0.0.1:8766'+route);
  const previous=await page.screenshot({fullPage:true,animations:'disabled',mask:[page.locator('iframe')]});
  await info.attach('previous',{body:previous,contentType:'image/png'});
  const a=PNG.sync.read(current),b=PNG.sync.read(previous);
  if(a.width===b.width&&a.height===b.height){
    const pixelmatch=(await import('pixelmatch')).default,diff=new PNG({width:a.width,height:a.height});
    const pixels=pixelmatch(a.data,b.data,diff.data,a.width,a.height,{threshold:0.15});
    if(pixels){await info.attach('visual-diff',{body:PNG.sync.write(diff),contentType:'image/png'});info.annotations.push({type:'visual-review',description:`${pixels} changed pixels. Review intentional changes; prior commit is not an approved design.`});}
  }else info.annotations.push({type:'visual-review',description:'Page dimensions changed; compare attached screenshots.'});
  expect.soft(overflow,'horizontal overflow').toBe(false);
  expect.soft(broken,'broken images').toEqual([]);
  expect.soft(errors,'JS runtime errors').toEqual([]);
  expect.soft(axe.violations,'accessibility violations').toEqual([]);
});
test('preview form validation and optional contact method',async({page})=>{
  await page.goto('http://127.0.0.1:8765/potolki/reechnye/');
  await page.locator('.rail-project-contact__actions button').click();
  const form=page.locator('dialog[open] form[data-lead-v2]');
  await expect(form).toBeVisible();
  const mixed = form.locator('[data-lead-contact]');
  await mixed.focus();
  await expect(mixed).toHaveValue('');
  await mixed.pressSequentially('9');
  await expect(mixed).toHaveValue('+7 (9');
  await mixed.fill('user');
  await mixed.press('Tab');
  await expect(form.locator('.lead-contact-error')).toBeVisible();
  await mixed.fill('user@example.ru');
  await mixed.press('Tab');
  await expect(form.locator('.lead-contact-error')).toBeHidden();
  await mixed.fill('');
  const select=form.locator('select').first();
  await expect(select).not.toHaveAttribute('required','');
  const preferences=form.locator('.lead-preferences');
  await expect(preferences).not.toHaveAttribute('open','');
  await expect(select).toBeHidden();
  await preferences.locator('summary').click();
  await expect(select).toBeVisible();
  await select.selectOption('email');
  await expect(form.locator('[data-lead-contact]')).toHaveAttribute('type','email');
  await select.selectOption('phone');
  await expect(form.locator('[data-lead-contact]')).toHaveAttribute('type','tel');
  expect(await form.evaluate(f=>f.checkValidity())).toBe(false);
  await expect(form.locator('input[type="checkbox"][required]')).not.toBeChecked();
  const contact=form.locator('[data-lead-contact]');
  await contact.focus();
  await expect(contact).toHaveValue('+7 (');
  await contact.pressSequentially('8');
  await expect(contact).toHaveValue('+7 (');
  await contact.pressSequentially('9190000000');
  await expect(contact).toHaveValue('+7 (919) 000-00-00');
  for(const raw of ['+7919000000','+791900000000']){
    await contact.fill(raw);
    await form.locator('[data-lead-submit]').click();
    expect(await contact.evaluate(el=>el.validity.customError)).toBe(true);
    expect(await contact.inputValue()).toContain(raw.slice(-3));
  }
  await select.selectOption('max');
  await contact.fill('+375 29 123-45-67');
  await expect(contact).toHaveValue('+375 29 123-45-67');
  await select.selectOption('telegram');
  await contact.fill('@project_test');
  await expect(contact).toHaveValue('@project_test');
  await select.selectOption('phone');
  await contact.fill('+79190000000');
  await expect(form.locator('[name="message"]')).not.toHaveAttribute('required','');
  await form.locator('[name="message"]').fill('Удобно обсудить после 14:00');
  await preferences.locator('summary').click();
  await expect(form.locator('[name="message"]')).toBeHidden();
  await form.locator('input[name="agree"]').check();
  await form.locator('[data-lead-submit]').click();
  await expect(page).toHaveURL(/\/spasibo\/$/);
  await expect(page.locator('[data-receipt-contact]')).toHaveText('+7 (919) 000-00-00');
  await expect(page.locator('[data-receipt-status]')).toContainText('заявка не отправлена');
  const details=page.locator('[data-details-panel]');
  await expect(details).not.toHaveAttribute('open','');
  await expect(page.locator('[name="message"]')).toBeHidden();
  await details.locator('summary').first().click();
  await expect(page.locator('[name="message"]')).toBeVisible();
  await expect(page.locator('[name="message"]')).toHaveValue('Удобно обсудить после 14:00');

  // A quick enquiry must work without opening the optional section at all.
  await page.goto('http://127.0.0.1:8765/potolki/reechnye/');
  await page.locator('.rail-project-contact__actions button').click();
  const quick=page.locator('dialog[open] form[data-lead-v2]');
  await quick.locator('[data-lead-contact]').fill('quick@example.com');
  await quick.locator('input[name="agree"]').check();
  await quick.locator('[data-lead-submit]').click();
  await expect(page).toHaveURL(/\/spasibo\/$/);
  await expect(page.locator('[data-receipt-contact]')).toHaveText('quick@example.com');
  await expect(page.locator('[data-receipt-status]')).toContainText('заявка не отправлена');

});

test('lead details cannot submit when the script does not load', async ({page}) => {
  await page.route('**/js/lead-journey-20261106.js*', route => route.abort());
  await page.goto('http://127.0.0.1:8765/spasibo/');
  await page.locator('[data-details-panel] > summary').click();
  await expect(page.locator('[data-details-fallback]')).toBeVisible();
  const form = page.locator('[data-lead-details]');
  await expect(form).toHaveAttribute('method', 'post');
  await expect(form).toBeHidden();
  await expect(form.locator('[data-details-submit]')).toBeDisabled();
  await expect(page).toHaveURL(/\/spasibo\/$/);
});

test('factory photo opens and closes without navigation',async({page})=>{
 await page.route('https://widgets.2gis.com/**',route=>route.fulfill({body:'Map'}));
 await page.goto('http://127.0.0.1:8765/o-zavode/');
 await page.locator('[data-photo]').first().click();
 const dialog=page.locator('dialog.av2-lightbox');
 await expect(dialog).toBeVisible();
 await expect(dialog.locator('img')).toHaveAttribute('src',/\S+/);
 await expect.poll(()=>dialog.locator('img').evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
 await page.keyboard.press('Escape');
 await expect(dialog).not.toBeVisible();
 await expect(page).toHaveURL(/\/o-zavode\/$/);
});


test('mobile menu remains visible and opens at 320px',async({page})=>{
 await page.setViewportSize({width:320,height:800});
 await page.goto('http://127.0.0.1:8765/');
 const burger=page.locator('.burger');
 const shape=await burger.evaluate(el=>({width:el.getBoundingClientRect().width,right:el.getBoundingClientRect().right,line:el.querySelector('span').getBoundingClientRect().width,viewport:document.documentElement.clientWidth}));
 expect(shape.width).toBeGreaterThanOrEqual(40);
 expect(shape.line).toBeGreaterThanOrEqual(16);
 expect(shape.right).toBeLessThanOrEqual(shape.viewport);
 await burger.click();
 await expect(burger).toHaveAttribute('aria-expanded','true');
 await expect(page.locator('.nav')).toBeVisible();
 await burger.click();
 await expect(page.locator('.nav')).toBeHidden();
});


async function openRailQuote(page){
 await page.locator('#cta [data-enquiry-form="page-quote"]').click();
 const form=page.locator('dialog[open] form[data-lead-v2]');
 await form.locator('summary').click();
 return form;
}
test('attachments survive the first step and refresh; removal persists',async({page})=>{
 await page.goto('http://127.0.0.1:8765/potolki/reechnye/');
 const form=await openRailQuote(page);
 const picker=form.locator('[data-lead-files]');
 await picker.setInputFiles([{name:'plan.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7 test')},{name:'photo.png',mimeType:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10])}]);
 await expect(form.locator('[data-file-list] li')).toHaveCount(2);
 await form.locator('textarea').fill('План и фото приложены');
 await form.locator('summary').click();await form.locator('[name=contact]').fill('files@example.com');await form.locator('[name=agree]').check();await form.locator('[data-lead-submit]').click();
 await expect(page).toHaveURL(/\/spasibo\/$/);
 await page.locator('[data-details-panel]>summary').click();
 await expect(page.locator('[data-file-list] li')).toHaveCount(2);
 await expect(page.locator('textarea')).toHaveValue('План и фото приложены');
 await page.reload();await page.locator('[data-details-panel]>summary').click();
 await expect(page.locator('[data-file-list] li')).toHaveCount(2);
 await page.getByRole('button',{name:'Убрать файл plan.pdf',exact:true}).click();
 await page.locator('[data-details-submit]').click();await expect(page.locator('[data-details-status]')).toContainText('но не отправлены');
 await page.reload();await page.locator('[data-details-panel]>summary').click();
 await expect(page.locator('[data-file-list] li')).toHaveCount(1);await expect(page.locator('[data-file-list]')).toContainText('photo.png');
});

test('attachment drop, duplicate and size/type limits preserve existing files',async({page})=>{
 await page.setViewportSize({width:320,height:900});await page.goto('http://127.0.0.1:8765/potolki/reechnye/');
 const form=await openRailQuote(page);const input=form.locator('[data-lead-files]'),error=form.locator('[data-file-error]');
 const drop=await page.evaluateHandle(()=>{const d=new DataTransfer();d.items.add(new File(['cad'],'project.dwg',{type:'application/octet-stream',lastModified:1}));return d;});
 await form.locator('textarea').dispatchEvent('drop',{dataTransfer:drop});
 await form.locator('textarea').dispatchEvent('drop',{dataTransfer:drop});await expect(form.locator('[data-file-list] li')).toHaveCount(1);
 for(const [name,mime,body,expected] of [['script.svg','image/svg+xml',Buffer.from('<svg/>'),'формат'],['empty.pdf','application/pdf',Buffer.alloc(0),'Пустой'],['big.pdf','application/pdf',Buffer.alloc(10*1048576+1),'10 МБ']]){
  await input.setInputFiles({name,mimeType:mime,buffer:body});await expect(error).toContainText(expected);await expect(form.locator('[data-file-list] li')).toHaveCount(1);
 }
 await input.setInputFiles(Array.from({length:5},(_,i)=>({name:`doc-${i}.pdf`,mimeType:'application/pdf',buffer:Buffer.from('pdf')})));await expect(error).toContainText('до 5');
 await input.setInputFiles([{name:'one.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(10*1048576)},{name:'two.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(10*1048576)}]);await expect(error).toContainText('Общий размер');
 await input.setInputFiles({name:'очень-длинное-название-плана-объекта-для-проверки-мобильной-вёрстки.pdf',mimeType:'application/pdf',buffer:Buffer.from('pdf')});
 await expect(error).toBeHidden();expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
 await expect(form.locator('[data-file-list] li')).toHaveCount(2);
 const axe=await new AxeBuilder({page}).include('dialog[open]').analyze();expect(axe.violations).toEqual([]);
});

test('blocked file storage keeps the user and attachment on the form',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:{open(){throw new Error('blocked')}}}));
 await page.goto('http://127.0.0.1:8765/potolki/reechnye/');const form=await openRailQuote(page);
 await form.locator('[data-lead-files]').setInputFiles({name:'plan.pdf',mimeType:'application/pdf',buffer:Buffer.from('pdf')});
 await form.locator('[name=contact]').fill('files@example.com');await form.locator('[name=agree]').check();await form.locator('[data-lead-submit]').click();
 await expect(page).toHaveURL(/reechnye/);await expect(form.locator('[data-file-list] li')).toHaveCount(1);await expect(form.locator('[data-lead-status]')).toBeVisible();await expect(form.locator('[data-lead-submit]')).toBeEnabled();
});

for (const width of [320, 390, 768, 1440]) test('home process keeps illustrations and text aligned at ' + width, async ({page}) => {
  await page.setViewportSize({width, height: 900});
  await page.goto('http://127.0.0.1:8765/');
  const section = page.locator('#poryadok-raboty');
  await expect(section.locator('.process-step:visible')).toHaveCount(4);
  await expect(section.locator('form, input, button')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
  await expect(section.locator('.process-step img')).toHaveCount(4);
  await expect(section.locator('.process-number, .process-result')).toHaveCount(0);
  const aligned = await section.locator('.process-step').evaluateAll(steps => steps.every(step => {
    const [image, heading, copy] = ['img', 'h3', 'p']
      .map(selector => step.querySelector(selector).getBoundingClientRect());
    return Math.abs(image.left - heading.left) < 1 &&
      Math.abs(copy.left - heading.left) < 1 &&
      heading.top >= image.bottom + 10 &&
      copy.top >= heading.bottom + 6;
  }));
  expect(aligned).toBe(true);
  const axe = await new AxeBuilder({page}).include('#poryadok-raboty').analyze();
  expect(axe.violations).toEqual([]);
});
test('home team portrait meets the footer with a matching fade',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 const photo=page.locator('.team__photo img');
 await photo.scrollIntoViewIfNeeded();
 expect(await photo.evaluate(async img=>{await img.decode();return img.naturalWidth;})).toBeGreaterThan(0);
 const seam=await page.evaluate(()=>{
   const photo=document.querySelector('.team__photo'),footer=document.querySelector('.footer');
   return {gap:footer.getBoundingClientRect().top-photo.getBoundingClientRect().bottom,
     fade:getComputedStyle(photo,'::after').backgroundImage,background:getComputedStyle(footer).backgroundColor};
 });
 expect(Math.abs(seam.gap)).toBeLessThan(1);
 expect(seam.fade).toContain(seam.background);
});
test('portfolio uses real project assets and excludes unpublished cases',async({page})=>{
 await page.goto('http://127.0.0.1:8765/obekty/');await expect(page.locator('h1')).toHaveText('Наши работы');
 const cards=page.locator('[data-case]');
 await expect(cards).toHaveCount(55);await expect(cards.locator('img')).toHaveCount(55);
 await expect(page.locator('main a[href*="angiofarm"],main a[href*="ave-vita"],main a[href*="freedom"]')).toHaveCount(0);
 await page.locator('[data-filters] button[data-val="urban"]').click();await expect(page.locator('[data-case]:visible').first()).toHaveAttribute('data-sector','urban');
 await page.goto('http://127.0.0.1:8765/obekty/#project-tolmachevo');
 const dialog=page.getByRole('dialog',{name:/Проекты НЗМО/});
 await expect(dialog).toBeVisible();
 await expect(dialog.locator('.portfolio-drawer__city')).toHaveText('г. Новосибирск');
 await expect(dialog.locator('a')).toHaveCount(0);
 const second=dialog.locator('[data-portfolio-image]').nth(1);
 await second.click();
 await expect(second).toHaveAttribute('aria-pressed','true');
 await expect(dialog.locator('figcaption')).toHaveText(await second.getAttribute('data-portfolio-caption'));
 await page.keyboard.press('Escape');
 await expect(dialog).toBeHidden();
 await expect(page).toHaveURL(/\/obekty\/$/);
});
test('FAQ accepts written questions and answers use available width',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});await page.goto('http://127.0.0.1:8765/servis/faq/');
 const form=page.locator('main form[data-lead="question"]');
 await expect(form.getByRole('textbox',{name:'Ваш вопрос'})).toBeVisible();
 await expect(form.locator('textarea')).toHaveAttribute('required','');
 await expect(form.getByRole('button',{name:'Задать вопрос'})).toBeEnabled();
 await expect(page.locator('#cta a[href="mailto:info@nzmo.ru"]')).toBeVisible();
 const widths=await page.locator('.faq .a').first().evaluate(el=>({answer:el.getBoundingClientRect().width,block:el.closest('details').getBoundingClientRect().width}));expect(widths.answer).toBeGreaterThan(widths.block*.95);
});
test('header order is consistent on all shared-layout pages',async()=>{
 const fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'../..');
 const expected=['Наши работы','Доставка и оплата','О заводе','Журнал','Контакты'];let count=0;
 function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.name.startsWith('.')||e.name==='node_modules'?[]:e.isDirectory()?walk(path.join(d,e.name)):e.name.endsWith('.html')?[path.join(d,e.name)]:[]);}
 for(const file of walk(root)){
   const html=fs.readFileSync(file,'utf8');
   if(!html.includes('class="menu-help"'))continue;
   count++;
   const nav=html.match(/<ul class="nav">([\s\S]*?)<\/ul>\s*<button[^>]*class="header__search"/);
   expect(nav,file).toBeTruthy();
   expect(nav[1],file).toContain('Продукция завода');
   expect(nav[1],file).toContain('Калькуляторы');
   const labels=[...nav[1].matchAll(/<li[^>]*>\s*<a\b[^>]*href="\/(?:obekty|servis\/dostavka-i-oplata|o-zavode|stati|kontakty)\/"[^>]*>([^<]+)<\/a>/g)].map(x=>x[1]);
   expect(labels,file).toEqual(expected);
 }
 expect(count).toBe(119);
});

for(const route of ['/potolki/reechnye/','/potolki/reechnye/kuboobraznye/','/potolki/grilyato/','/potolki/armstrong-t24/']) test('calculator passes fresh parameters into short modal '+route,async({page})=>{
 await page.setViewportSize({width:320,height:844});await page.goto('http://127.0.0.1:8765'+route);
 const calc=page.locator('#kalkulyator'),cta=calc.locator('[data-rc-cta],[data-gc-cta]'),dlg=page.locator('dialog.calc-lead');
 await calc.locator('[name=s]').fill('245');await calc.locator('[name=p]').fill('42');await calc.locator('[name=z]').fill('7');
 await cta.click();await expect(dlg).toBeVisible();await expect(page).toHaveURL('http://127.0.0.1:8765'+route);
 await expect(dlg.locator('[name=config]')).toHaveValue(/Площадь: 245 м²[\s\S]*42 м[\s\S]*Запас на подрезку: 7 %[\s\S]*Предварительный расчёт комплектующих/);
 await expect(dlg.locator('[name=contact]')).toBeFocused();await expect(dlg.locator('[name=agree]')).not.toBeChecked();
 await dlg.locator('[data-lead-submit]').click();await expect(dlg).toBeVisible();await expect(page).not.toHaveURL(/spasibo/);
 await dlg.locator('[name=contact]').fill('+79190000000');await dlg.locator('[data-lead-submit]').click();await expect(dlg).toBeVisible();
 await dlg.press('Escape');await expect(cta).toBeFocused();await calc.locator('[name=s]').fill('310');await cta.click();
 await expect(dlg.locator('[name=config]')).toHaveValue(/Площадь: 310 м²/);await expect(dlg.locator('[name=contact]')).toHaveValue('+7 (919) 000-00-00');
 await dlg.locator('summary').click();const axe=await new AxeBuilder({page}).include('.calc-lead').analyze();expect(axe.violations).toEqual([]);
 expect(await dlg.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 await dlg.locator('[name=agree]').check();await dlg.locator('[data-lead-submit]').click();await expect(page).toHaveURL(/\/spasibo\/$/);
 const draft=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('nzmo_lead_v2')).payload);
 expect(draft.config).toContain('Площадь: 310 м²');expect(draft.config).toContain('Запас на подрезку: 7 %');expect(draft.contact_method).toBe('phone');expect(draft.quantity).toBe('310 м²');
 await expect(page.locator('[data-receipt-status]')).toContainText('заявка не отправлена');
});
test('calculator rejects invalid inputs and retains draft after adapter failure',async({page})=>{
 await page.addInitScript(()=>{window.NzmoLeadTransport={ready:true,create:async data=>{window.capturedLead=data;throw new Error('offline');}};});
 await page.goto('http://127.0.0.1:8765/potolki/reechnye/');const calc=page.locator('[data-railcalc]'),cta=calc.locator('[data-rc-cta]'),dlg=page.locator('.calc-lead');
 for(const invalid of ['','0','-10']){await calc.locator('[name=s]').fill(invalid);await cta.click();await expect(dlg).not.toBeVisible();}
 await calc.locator('[name=s]').fill('120');await cta.click();await dlg.locator('[name=contact]').fill('+79190000000');await dlg.locator('[name=agree]').check();await dlg.locator('[data-lead-submit]').click();
 await expect(dlg.locator('[data-lead-status]')).toContainText('Не удалось отправить');await expect(dlg.locator('[name=contact]')).toHaveValue('+7 (919) 000-00-00');
 expect((await page.evaluate(()=>window.capturedLead)).config).toContain('Площадь: 120 м²');await expect(dlg.locator('[data-lead-submit]')).toBeEnabled();
});
test('contacts are compact and company details remain downloadable',async({page,request})=>{
 await page.route('https://widgets.2gis.com/**',route=>route.fulfill({body:'Map'}));
 await page.goto('http://127.0.0.1:8765/kontakty/');await expect(page.locator('main form')).toHaveCount(0);await expect(page.locator('.contacts-legal')).toHaveCount(0);
 await expect(page.locator('.contacts-departments article')).toHaveCount(3);await expect(page.locator('.contacts-company-card')).toHaveAttribute('download','');
 const href=await page.locator('.contacts-company-card').getAttribute('href');const response=await request.get('http://127.0.0.1:8765'+href);expect(response.ok()).toBe(true);expect((await response.body()).subarray(0,4).toString()).toBe('%PDF');
 await expect(page.locator('.contacts-departments a[href^="mailto:buh@nzmo.ru"]')).toHaveCount(1);await expect(page.locator('.contacts-departments a[href^="mailto:info@nzmo.ru"]')).toHaveCount(2);
 await expect(page.locator('a[href="#cta"]')).toHaveCount(0);
});

for(const route of ['/kontakty/','/o-zavode/']) test('map loads automatically and switches locations '+route,async({page})=>{
 let requests=0;await page.route('https://widgets.2gis.com/**',async r=>{if(r.request().method()==='GET')requests++;await r.fulfill({status:200,contentType:'text/html',body:'<html lang="ru"><title>Карта для проверки</title><body>2ГИС mock</body></html>'});});
 await page.goto('http://127.0.0.1:8765'+route);const frame=page.locator('#nzmo-map');
 if(route==='/o-zavode/'){
  await expect(frame).not.toHaveAttribute('src',/.+/);
  expect(requests).toBe(0);
 }
 await page.locator('.location-stage').scrollIntoViewIfNeeded();
 await expect(frame).toHaveAttribute('loading','eager');
 await expect.poll(()=>requests).toBe(1);
 await expect(frame).toHaveAttribute('src',/widgets\.2gis\.com/);
 await expect(frame).toHaveAttribute('src',/70000001090500146%2C70000001053671670/);
 await expect(page.locator('[data-map-load],.location-intro')).toHaveCount(0);
 await page.locator('[data-map="office"]').click();await expect(frame).toHaveAttribute('src',/55\.03897/);
 await page.locator('[data-map="production"]').click();await expect(frame).toHaveAttribute('src',/55\.005844/);
 const overview=page.locator('[data-map="overview"]');
 if(route==='/kontakty/'){
  await overview.click();await expect(frame).toHaveAttribute('src',/70000001090500146%2C70000001053671670/);
 }else{
  await expect(overview).toHaveCount(0);
 }
 await expect(page.locator('.location-card a[href*="directions"]')).toHaveCount(2);await expect(page.locator('.location-fallback a')).toHaveCount(2);
 await page.evaluate(()=>document.fonts.ready);
 for(const width of [1440,761,390]){
  await page.setViewportSize({width,height:900});
  const [first,last,map,links]=await page.locator('.location-card,.location-stage,.location-fallback').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()));
  if(width>760){
   expect(first.top).toBeCloseTo(map.top,0);
   expect(last.bottom).toBeCloseTo(map.bottom,0);
   expect(first.height).toBeCloseTo(last.height,0);
  }else{
   expect(map.top).toBeGreaterThan(last.bottom);
  }
  expect(links.top).toBeGreaterThan(map.bottom);
 }
});
for(const route of ['/kontakty/','/o-zavode/']) test('map keeps both addresses when 2GIS is unreachable '+route,async({page})=>{
 await page.route('https://widgets.2gis.com/**',r=>r.abort());
 await page.route('https://yandex.ru/map-widget/**',r=>r.fulfill({body:'Map'}));
 await page.goto('http://127.0.0.1:8765'+route);
 const frame=page.locator('#nzmo-map');
 await page.locator('.location-stage').scrollIntoViewIfNeeded();
 await expect(frame).toHaveAttribute('src',/^https:\/\/yandex\.ru\/map-widget\//);
 const markers=new URL(await frame.getAttribute('src')).searchParams.get('pt');
 expect(markers.split('~').map(point=>point.split(',').slice(0,2).join(','))).toEqual(['82.838785,55.005844','82.907333,55.03897']);
 await expect(page.locator('.location-fallback a[href^="https://2gis.ru/"]')).toHaveCount(2);
 for(const [key,lon,lat] of [['office','82.907333','55.03897'],['production','82.838785','55.005844']]){
   const button=page.locator('[data-map="'+key+'"]');
   await button.click();
   await expect(button).toHaveAttribute('aria-pressed','true');
   expect(new URL(await frame.getAttribute('src')).searchParams.get('ll')).toBe(lon+','+lat);
   await expect(page.locator('.location-card').filter({has:button}).locator('a')).toHaveAttribute('href','https://yandex.ru/maps/?rtext=~'+lat+','+lon);
 }
 await page.getByRole('button',{name:'Вернуться к 2ГИС'}).click();
 await expect(frame).toHaveAttribute('src',await frame.getAttribute('data-production'));
 await expect(page.locator('.location-card a[href*="directions"]')).toHaveCount(2);
});
test('slow map never hides the frame or blocks address links',async({page})=>{
 await page.route('https://widgets.2gis.com/**',()=>new Promise(()=>{}));
 await page.goto('http://127.0.0.1:8765/kontakty/',{waitUntil:'domcontentloaded'});
 const frame=page.locator('#nzmo-map');await page.locator('.location-stage').scrollIntoViewIfNeeded();await expect(frame).toBeVisible();
 expect(await frame.evaluate(el=>getComputedStyle(el).opacity)).toBe('1');
 await expect(frame).not.toHaveAttribute('aria-hidden','true');await expect(page.locator('.location-intro')).toHaveCount(0);
 await expect(page.locator('.location-card a').first()).toBeVisible();
});
test('map works without site JavaScript',async({browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false});const page=await context.newPage();let requested=false;
 await page.route('https://widgets.2gis.com/**',async r=>{requested=true;await r.fulfill({body:'Map'});});
 await page.goto('http://127.0.0.1:8765/kontakty/');expect(requested).toBe(true);await expect(page.locator('.location-stage iframe[src]')).toBeVisible();
 await expect(page.locator('.location-card a[href*="directions"]')).toHaveCount(2);await context.close();
});

test('T24 rectangular module updates the count, profiles and quote',async({page})=>{
  await page.goto('http://127.0.0.1:8765/potolki/armstrong-t24/');
  const calc=page.locator('[data-t24calc]');
  const result=calc.locator('[data-t24-count]');
  await expect(result).toHaveText('292');
  await expect(calc.locator('table[aria-label]').getByText('Т-профиль поперечный 0,6 м',{exact:true})).toBeVisible();
  await calc.getByRole('button',{name:'600 × 1200',exact:true}).click();
  await expect(result).toHaveText('146');
  await expect(calc.locator('[data-t24-diagram="600"]')).toBeHidden();
  await expect(calc.locator('[data-t24-diagram="1200"]')).toBeVisible();
  await expect(calc.locator('table[aria-label]').getByText('Т-профиль поперечный 0,6 м',{exact:true})).toHaveCount(0);
  await calc.getByRole('button',{name:'Металлическая кассета',exact:true}).click();
  await expect(calc.locator('table[aria-label]').getByText('Кассета 600 × 1200',{exact:true})).toBeVisible();
  await calc.getByRole('link',{name:'Получить точный расчёт'}).click();
  await expect(page.locator('.calc-lead [data-calc-parameters]')).toContainText('Размер модуля: 600 × 1200 мм');
});

test('team note aligns with the outer portraits',async({page})=>{
  await page.route('https://widgets.2gis.com/**',r=>r.fulfill({body:'Map'}));
  await page.goto('http://127.0.0.1:8765/o-zavode/');
  await expect(page.locator('#komanda .team-person__role')).toHaveCount(15);
  await expect(page.locator('#komanda').getByRole('heading',{name:/^(Руководство|Руководители проектов)$/})).toHaveCount(0);
  for(const width of [1366,820,390]){
    await page.setViewportSize({width,height:850});
    const portraits=page.locator('.team__grid--projects .team-person__portrait');
    const left=await portraits.first().boundingBox(),right=await portraits.last().boundingBox();
    const note=await page.locator('.team__project-note').boundingBox();
    expect(Math.abs(note.x-left.x)).toBeLessThan(1);
    expect(Math.abs(note.x+note.width-right.x-right.width)).toBeLessThan(1);
  }
});

test('factory photos expand on hover, support keyboard and mobile controls, and open full-size',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.route('https://widgets.2gis.com/**',route=>route.fulfill({body:'Map'}));
  await page.goto('http://127.0.0.1:8765/o-zavode/');
  const gallery=page.getByRole('tablist',{name:'Фотографии производства'});
  const views=gallery.getByRole('tab');
  await expect(views).toHaveText(['Резка рулона','Подача листа','Рейка','Окраска']);
  await expect(views.first()).toHaveAttribute('aria-selected','true');
  const cutting=gallery.getByRole('tab',{name:'Резка рулона'});
  const paint=gallery.getByRole('tab',{name:'Окраска'});
  const collapsed=await paint.boundingBox();
  await page.mouse.move(collapsed.x+collapsed.width/2,collapsed.y+collapsed.height/2);
  await expect(paint).toHaveAttribute('aria-selected','true');
  await expect.poll(async()=> (await paint.boundingBox()).width).toBeGreaterThan(collapsed.width*2);
  await paint.press('ArrowRight');
  await expect(cutting).toHaveAttribute('aria-selected','true');
  await expect.poll(async()=> (await cutting.boundingBox()).width).toBeGreaterThan(collapsed.width*2);
  const cuttingPhoto=page.getByRole('link',{name:'Увеличить фото — Продольная резка рулона'});
  await cuttingPhoto.click();
  const lightbox=page.getByRole('dialog',{name:'Просмотр фотографии'});
  await expect(lightbox).toBeVisible();
  await expect(lightbox.locator('img')).toHaveAttribute('src','/img/factory-metal-coil-1600.webp');
  await page.keyboard.press('Escape');
  await expect(cuttingPhoto).toBeFocused();
  await cutting.press('ArrowLeft');
  await expect(gallery.getByRole('tab',{name:'Окраска'})).toHaveAttribute('aria-selected','true');

  await page.setViewportSize({width:390,height:844});
  await page.reload();
  await expect(cutting).toHaveAttribute('aria-selected','true');
  await gallery.getByRole('tab',{name:'Подача листа'}).click();
  await expect(page.getByRole('tabpanel',{name:'Подача листа'})).toBeVisible();
  await expect(page.locator('#about-factory-panel-razmotka')).toBeHidden();
});

test('factory project index scrolls to every case and updates its preview',async({page})=>{
  await page.setViewportSize({width:1440,height:960});
  await page.route('https://widgets.2gis.com/**',route=>route.fulfill({body:'Map'}));
  await page.goto('http://127.0.0.1:8765/obekty/');
  const expected=await page.locator('main [data-case] .card__title a').evaluateAll(links=>links.map(link=>link.getAttribute('href')).sort());
  await page.goto('http://127.0.0.1:8765/o-zavode/');
  const list=page.getByRole('region',{name:'Список проектов'});
  const rows=list.locator('[data-project-select]');
  await expect(rows).toHaveCount(expected.length);
  expect(await rows.evaluateAll(links=>links.map(link=>link.getAttribute('href')).sort())).toEqual(expected);
  expect(await rows.evaluateAll(links=>links.every(link=>Boolean(link.dataset.projectWork?.trim())))).toBe(true);
  await expect(page.locator('[data-project-description]')).toHaveText(await rows.first().getAttribute('data-project-work'));
  expect(await list.evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
  const photo=page.locator('[data-project-preview] [data-photo]');
  const listBox=await list.boundingBox();
  const photoBox=await photo.boundingBox();
  const cards=list.locator('[data-project-row]');
  const fourthRow=await cards.nth(3).boundingBox();
  const fifthRow=await cards.nth(4).boundingBox();
  expect(Math.abs(listBox.y-photoBox.y)).toBeLessThan(1);
  expect(Math.abs(listBox.height-photoBox.height)).toBeLessThan(1);
  expect(Math.abs(fourthRow.y+fourthRow.height-listBox.y-listBox.height)).toBeLessThan(1);
  expect(fifthRow.y).toBeGreaterThanOrEqual(listBox.y+listBox.height-1);
  await expect(page.locator('#obekty a:not([data-photo]):not([data-project-select])')).toHaveCount(0);

  const last=rows.last();
  const lastPhoto=await last.getAttribute('data-project-zoom');
  const lastWork=await last.getAttribute('data-project-work');
  await last.click();
  expect(await list.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await expect(last).toHaveAttribute('aria-current','true');
  await expect(photo).toHaveAttribute('href',lastPhoto);
  await expect(page.locator('[data-project-description]')).toHaveText(lastWork);
  await photo.click();
  await expect(page.locator('.av2-lightbox')).toBeVisible();
  await expect(page.locator('.av2-lightbox figcaption')).toContainText(lastWork);
  await page.keyboard.press('Escape');
  await expect(page.locator('.av2-lightbox')).toBeHidden();

  await page.getByRole('button',{name:'МАФ',exact:true}).click();
  await expect(page.locator('[data-project-count]')).toHaveText('15 проектов');
  expect(await list.evaluate(el=>el.scrollTop)).toBe(0);
  await expect(page.locator('[data-project-title]')).toHaveText('Сквер «Крылья Сибири»');
  await page.getByRole('button',{name:'Все',exact:true}).click();
  await expect(page.locator('[data-project-count]')).toHaveText('55 проектов');
  await expect(page.locator('main #cta')).toHaveCount(0);
  await expect(page.locator('main [data-partner-ribbon]')).toHaveCount(1);
});

test('the home offer carries the revealed code into the enquiry', async ({ browser }) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });

  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:8765/#osobye-usloviya');
    const offer = page.getByRole('region', { name: 'Получите специальные условия' });
    const foil = offer.locator('canvas');
    const code = offer.locator('code');
    const show = offer.getByRole('button', { name: 'Показать код' });
    const request = offer.getByRole('link', { name: 'Добавить код в заявку' });

    const cookies = page.getByRole('button', { name: 'Отклонить', exact: true });
    if (await cookies.isVisible()) await cookies.click();

    await expect(code).toHaveAttribute('aria-hidden', 'true');
    await expect(request).toBeHidden();
    await foil.scrollIntoViewIfNeeded();
    const bounds = await foil.boundingBox();
    const y = bounds.y + bounds.height / 2;
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: bounds.x + 6, y }],
    });
    await expect(foil).toBeVisible();
    for (const share of [.25, .5, .75, .94]) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: bounds.x + bounds.width * share, y }],
      });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(foil).toBeHidden();
    await expect(request).toBeVisible();
    const scratchedCode = await code.innerText();
    expect(scratchedCode).toMatch(/^[0-9]{5}$/);
    await expect(offer.getByRole('status')).toHaveText('Ваш код: ' + scratchedCode);

    await page.reload();
    await expect(show).toBeVisible();
    await show.focus();
    await page.keyboard.press('Enter');
    await expect(request).toBeFocused();
    await expect(code).not.toHaveAttribute('aria-hidden', 'true');
    const enquiryCode = await code.innerText();
    expect(enquiryCode).toMatch(/^[0-9]{5}$/);

    await request.press('Enter');
    await expect(page).toHaveURL('http://127.0.0.1:8765/#osobye-usloviya');
    const form = page.locator('dialog[open] form');
    await expect(form.locator('[data-config-echo]')).toHaveText('Тема заявки · проект с кодом ' + enquiryCode);
    await form.locator('[data-lead-contact]').fill('offer@example.com');
    await form.locator('[name=agree]').check();
    await form.locator('[data-lead-submit]').click();
    await expect(page).toHaveURL(/\/spasibo\/$/);
    const draft = await page.evaluate(() => JSON.parse(sessionStorage.getItem('nzmo_lead_v2')));
    expect(draft.mode).toBe('preview');
    expect(draft.payload.config).toBe('проект с кодом ' + enquiryCode);
  } finally {
    await context.close();
  }
});

test('shared Grilyato selection keeps its size, shade, price and enquiry', async ({page}) => {
  const base = 'http://127.0.0.1:8765';
  await page.goto(base + '/potolki/grilyato/#kd-grilyato-wood');
  const dialog = page.locator('#kd-grilyato-wood');
  await dialog.getByRole('button', {name:'75 × 75', exact:true}).click();
  await dialog.locator('button[data-c=w_moren]').click();
  await expect(page).toHaveURL(/finish=wood/);
  expect(new URL(page.url()).searchParams.get('cell')).toBe('75');
  expect(new URL(page.url()).searchParams.get('shade')).toBe('w_moren');
  await page.reload();
  await expect(dialog.locator('.kd__chips [aria-pressed=true]')).toHaveText('75 × 75');
  await expect(dialog.locator('.kd__price:visible b')).toHaveText(/1\s710/);
  await expect(dialog.locator('.kd__fig:visible img').first()).toHaveAttribute('src', /wood-1-w_moren/);
  await dialog.locator('[data-kd-cta]').first().click();
  await expect(page.getByRole('dialog', {name:'Рассчитать проект'}).locator('[name=config]')).toHaveValue(/под дерево.*75 × 75.*Морёный дуб/);
});


test('a plate rail configuration can be shared and sent with the same visible parameters', async ({page}) => {
  await page.goto('http://127.0.0.1:8765/potolki/reechnye/#kd-reechnye-plate');
  const card = page.locator('#kd-reechnye-plate');
  await card.getByRole('button', {name:'150 × 10', exact:true}).click();
  await card.getByRole('button', {name:'RAL 7024 графит', exact:true}).click();
  await expect(page).toHaveURL(/product=reechnye-plate/);
  const recipient = await page.context().newPage();
  await recipient.goto(page.url());
  const restored = recipient.locator('#kd-reechnye-plate');
  await expect(restored.getByRole('button', {name:'150 × 10', exact:true})).toHaveAttribute('aria-pressed', 'true');
  await expect(restored.getByRole('button', {name:'RAL 7024 графит', exact:true})).toHaveAttribute('aria-pressed', 'true');
  await restored.getByRole('button', {name:'Рассчитать мой проект'}).click();
  const form = recipient.getByRole('dialog', {name:'Рассчитать проект'}).locator('form');
  const config = form.getByRole('textbox', {name:'Выбранная комплектация'});
  await expect(config).toBeVisible();
  await expect(config).toHaveValue(/рейка пластинчатая, сечение 150 × 10, шаг 90, RAL 7024 графит/);
  expect(await form.evaluate(f => new FormData(f).getAll('config'))).toEqual([await config.inputValue()]);
  await expect(form.getByRole('button', {name:'Отправить параметры на расчёт'})).toBeVisible();
  await config.fill('Моя комплектация');
  await expect(config).toHaveValue('Моя комплектация');
  await form.locator('[name=contact]').fill('user@example.test');
  await form.getByRole('button', {name:'Убрать тему заявки'}).click();
  expect(await form.evaluate(f => new FormData(f).get('config'))).toBe('');
  await expect(form.locator('[name=contact]')).toHaveValue('user@example.test');
  await expect(form.getByRole('button', {name:'Получить расчёт'})).toBeVisible();
  await recipient.close();
});

test('installation and journal requests open on the same page with their own context', async ({page}) => {
  for (const [path, selector, topic] of [
    ['/potolki/grilyato/', '.minst__act button', 'Расчёт с монтажом'],
    ['/stati/akustika-v-shkole/', 'main [data-enquiry-samples]', 'Образцы и выкраска'],
  ]) {
    const url = 'http://127.0.0.1:8765' + path;
    await page.goto(url);
    await page.locator(selector).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog.locator('[name=contact]')).toBeVisible();
    await expect(dialog.locator('[name=config]')).toHaveValue(new RegExp(topic));
    await expect(page).toHaveURL(url);
    await page.keyboard.press('Escape');
    await expect(page.locator(selector)).toBeFocused();
  }
});
test('Grilyato wattage changes keep the same controls under the pointer', async ({page}) => {
  await page.route('**/*', route => route.request().url().startsWith('http://127.0.0.1:8765/') ? route.continue() : route.abort());
  await page.emulateMedia({reducedMotion:'no-preference'});
  for (const [width,height] of [[1440,900],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.goto('http://127.0.0.1:8765/osveshchenie/dlya-grilyato/');
    await page.evaluate(() => document.fonts.ready);
    for (const size of [100,75,50]) {
      await page.locator('a.k3__card[data-kd="kd-led-grid-' + size + '"]').click();
      const dialog = page.locator('dialog.kd[open]');
      await dialog.evaluate(d => Promise.all(d.getAnimations().map(a => a.finished)));
      const position = () => dialog.evaluate(d => [scrollY, d, d.querySelector('.light-family'), d.querySelector('.light-choice'), d.querySelector('.kd__price:not([hidden])')]
        .map(el => typeof el === 'number' ? el : el.getBoundingClientRect().top));
      for (const product of ['lgrill-c' + size, 'led-grid-' + size]) {
        if (product.startsWith('led-')) {
          await dialog.locator(width > 900 ? '.kd__info' : '.kd__in').evaluate((el,px) => el.scrollTop = px, width > 900 ? 65 : 180);
        }
        const before = await position();
        await dialog.locator('.light-family a').click();
        await expect(dialog).toHaveAttribute('id','kd-' + product);
        expect(new URL(page.url()).searchParams.get('product')).toBe(product);
        expect(await dialog.evaluate(el => getComputedStyle(el).animationName)).toBe('none');
        const after = await position();
        after.forEach((v,i) => expect(Math.abs(v - before[i])).toBeLessThan(1));
      }
      await page.keyboard.press('Escape');
      await expect(page).not.toHaveURL(/product=/);
    }
  }
});

test('ceiling previews and priced lighting variants retain visible amounts and units', async ({page}) => {
  const base = 'http://127.0.0.1:8765';
  await page.goto(base + '/potolki/');
  for (const [path, unit] of [['grilyato','м²'], ['reechnye','п. м'], ['armstrong-t24','м²']]) {
    const price = page.locator('.bento__i[href="/potolki/' + path + '/"] .price');
    await expect(price).toBeVisible();
    await expect(price).toContainText(unit);
    await expect(price).toContainText(/[\d\s]+₽/);
  }
  for (const [path, count] of [['/potolki/armstrong-t24/',20], ['/osveshchenie/lineynye/',13], ['/osveshchenie/dlya-grilyato/',4]]) {
    await page.goto(base + path);
    const prices = page.locator('dialog[id^="kd-led-"] .kd__price[data-v] > b');
    await expect(prices).toHaveCount(count);
    for (const value of await prices.allTextContents()) expect(value).toMatch(/[\d\s]+₽\s*\/\s*шт/);
    const previews = page.locator('a.k3__card[href*="product=led-"] .price--chip');
    expect(await previews.count()).toBeGreaterThan(0);
    for (const preview of await previews.all()) {
      await expect(preview).toBeVisible();
      await expect(preview).toContainText(/[\d\s]+₽\s*\/\s*шт/);
    }
  }
});

test('retail starting prices match the ceiling cards and structured offers', async ({page}) => {
  const amount = s => Number(s.replace(/\s/g, '').replace(',', '.').match(/\d+(?:\.\d+)?/)[0]);
  for (const [route, [heroPrice, ...cardPrices]] of [
    ['grilyato', [1239, 2473, 1554, 1239]],
    ['grilyato/yacheyka-100', [1239, 1239, 1363]],
    ['grilyato/yacheyka-75', [1554, 1554, 1710]],
    ['grilyato/yacheyka-50', [2473, 2473, 2721]],
    ['reechnye', [258, 258]],
    ['reechnye/kuboobraznye', [258, 258]],
    ['armstrong-t24', [444.44, 444.44]],
    ['armstrong-t24/mineralnaya-plita', [444.44, 444.44, 444.44]],
    ['armstrong-t24/t24-profil', [41.67, 41.67, 43.75, 45]],
  ]) {
    await page.goto('http://127.0.0.1:8765/potolki/' + route + '/');
    const hero = page.locator('.price--hero');
    await expect(hero).toBeVisible();
    await expect(hero).toContainText('от');
    expect(amount(await hero.innerText()), route).toBe(heroPrice);
    const cards = await page.locator('.price--chip b').allTextContents();
    expect(cards.slice(0, cardPrices.length).map(amount), route).toEqual(cardPrices);
    const json = await page.locator('script[type="application/ld+json"]').allTextContents();
    const offers = json.flatMap(text => [...text.matchAll(/"lowPrice"\s*:\s*"?([\d.]+)/g)].map(m => Number(m[1])));
    if (offers.length || ['grilyato','reechnye/kuboobraznye','armstrong-t24','armstrong-t24/mineralnaya-plita','armstrong-t24/t24-profil'].includes(route)) {
      expect(offers, route).toContain(heroPrice);
    }
  }
});

test('product menu opens a question with the selected category', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('http://127.0.0.1:8765/');
  const trigger = page.locator('.nav__prod');
  for (const [key, count, topic] of [['potolki',6,'Подвесные потолки'], ['fasady',5,'Фасадные системы']]) {
    await trigger.click();
    await page.locator('.mega2__nav [data-pane="'+key+'"]').hover();
    const pane = page.locator('.mega2__pane[data-pane="'+key+'"]');
    await expect(pane).toBeVisible();
    await expect(pane.locator('.menu-card')).toHaveCount(count);
    await expect(pane.getByRole('link',{name:'Позвонить'})).toHaveAttribute('href','tel:+73832349152');
    if (key === 'potolki') {
      const cassette = pane.getByRole('link',{name:/Кассетные потолки/});
      await expect(cassette).toHaveAttribute('href','/potolki/kassetnye/');
      await expect(cassette.locator('img')).toHaveCount(3);
      await expect(cassette).toContainText('Hook-on · Aquastil · Clip-in');
      await expect(cassette.locator('img').nth(1)).toHaveAttribute('src','/img/kassetnye/nerzhaveyushchaya-stal-volna.webp');
      await expect(cassette.locator('img').last()).toHaveAttribute('src','/img/kassetnye/clip-in-belyy.webp');
      await expect(pane.locator('a[href^="/potolki/kassetnye/"]')).toHaveCount(1);
      await expect(page.locator('.mobile-systems a[href^="/potolki/kassetnye/"]')).toHaveAttribute('href','/potolki/kassetnye/');
      await expect(pane.getByRole('button',{name:'Написать в чат'})).toBeVisible();
      await page.evaluate(() => window.dispatchEvent(new Event('nzmo:chat-unavailable')));
    }
    await pane.getByRole('button',{name:'Задать вопрос'}).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog.locator('form')).toHaveAttribute('data-lead','question');
    await expect(dialog.getByRole('textbox',{name:'Ваш вопрос'})).toBeVisible();
    await expect(dialog.locator('[name=config]')).toHaveValue('Консультация · '+topic);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  }
});

test('mobile consultation uses live chat only when available and falls back to the form', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(() => sessionStorage.setItem('nzmo-cookie-no','1'));
  await page.goto('http://127.0.0.1:8765/');
  async function openMenu() {
    await page.locator('.burger').click();
    await page.locator('.nav__prod').click();
  }
  await openMenu();
  const chatButton = page.getByRole('button',{name:'Написать в чат'});
  await expect(chatButton).toHaveCount(1);
  await page.route('https://crm.nzmo.ru/**', route => route.fulfill({
    contentType:'application/javascript',
    body:`window.dispatchEvent(new CustomEvent('onBitrixLiveChat', {detail:{widget:{
      open() {
        if (document.body.dataset.chatOpened) throw Error('offline');
        document.body.dataset.chatOpened = 'yes';
      }
    }}}));`
  }));
  await chatButton.click();
  await expect(page.locator('body')).toHaveAttribute('data-chat-opened','yes');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await openMenu();
  await chatButton.click();
  await expect(page.getByRole('dialog',{name:'Задать вопрос'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.burger')).toBeFocused();
});


test('Bitrix chat stays unloaded until a click, even after consent and navigation', async ({page}) => {
  let loads = 0;
  await page.route('https://crm.nzmo.ru/**', route => {
    loads++;
    return route.fulfill({
      contentType: 'application/javascript',
      body: `window.dispatchEvent(new CustomEvent('onBitrixLiveChat', {detail:{widget:{
        open() { document.body.dataset.chatOpened = 'yes'; }
      }}}));`
    });
  });
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('[data-cookie-ok]').click();
  await expect(page.locator('script[src*="crm.nzmo.ru"]')).toHaveCount(0);
  await page.goto('http://127.0.0.1:8765/potolki/');
  expect(await page.evaluate(() => window.nzmoConsent)).toBe(true);
  await expect(page.locator('script[src*="crm.nzmo.ru"]')).toHaveCount(0);
  expect(loads).toBe(0);
  await page.getByRole('button', {name:'Открыть онлайн-чат'}).click();
  await expect(page.locator('body')).toHaveAttribute('data-chat-opened','yes');
  await page.reload();
  await expect(page.locator('[data-nzmo-chat]')).toBeVisible();
  await expect(page.locator('script[src*="crm.nzmo.ru"]')).toHaveCount(0);
  expect(loads).toBe(1);
});

test('mobile cookie notice stays in place when fonts arrive late',async({page})=>{
  await page.setViewportSize({width:412,height:823});
  await page.addInitScript(()=>{
    window.noticeShifts=[];
    new PerformanceObserver(list=>{
      for(const e of list.getEntries()){
        if(!e.hadRecentInput && e.sources.some(s=>s.node?.closest?.('[data-cookie]'))) window.noticeShifts.push(e.value);
      }
    }).observe({type:'layout-shift',buffered:true});
  });
  await page.route('**/*.woff2', async route=>{
    await new Promise(resolve=>setTimeout(resolve,160));
    await route.continue();
  });
  await page.goto('http://127.0.0.1:8765/');
  const banner=page.locator('[data-cookie]');
  await expect(banner).toBeVisible();
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  });
  expect(await page.evaluate(()=>window.noticeShifts)).toEqual([]);
  await banner.getByRole('button',{name:'Отклонить'}).click();
  await page.reload();
  await expect(banner).toBeHidden();
  expect(await page.evaluate(()=>window.nzmoConsent)).toBe(false);
});

for(const [route,selector] of [['/','.factory-selector__stage'],['/o-zavode/','.project-index__photo'],['/potolki/reechnye/','[data-near-image]'],['/maf/skulptury/','[data-stage]']]){
  test('first screen and delayed images '+route,async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(()=>sessionStorage.setItem('nzmo-cookie-no','1'));
    await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());
    await page.goto('http://127.0.0.1:8765'+route);
    const hero=page.locator('main img[fetchpriority="high"]').first();
    await expect.poll(()=>hero.evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
    const box=page.locator(selector).last();
    const img=box.locator('img[loading=lazy]').first();
    expect(await box.evaluate(el=>el.getBoundingClientRect().top)).toBeGreaterThan(844+240);
    expect(await img.evaluate(i=>i.naturalWidth)).toBe(0);
    await box.scrollIntoViewIfNeeded();
    await expect.poll(()=>img.evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
    await expect(img).toBeVisible();
  });
}
