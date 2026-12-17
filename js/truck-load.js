// Pilot on the calculator hub. Dimensions in millimetres. Shipping estimates only.
(() => {
  const { ceil, floor, min, max, round } = Math;
  const fmt = n => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  const dimensions = p => [p.l,p.w,p.h].map(fmt).join(' × ') + ' мм';

  // Package sizes and pack counts from the factory calculator, Dec 2026.
  // Use the published outer height for 1.2 (800); reserve approximate tare and hardware.
  function packages(system, bill, options) {
    const { totals: n, kg } = bill;
    const items = [];
    function add(kind, label, l, w, h, count = 1, tiers = 1) {
      for (let i=0; i<count; i++) items.push({kind,label,l,w,h,tiers});
    }
    function boxes(count, perLayer, layers, height, length, label) {
      while (count > 0) {
        const used = min(layers, ceil(count / perLayer));
        add('pallet',label,length,1200,150 + height * used);
        count -= layers * perLayer;
      }
    }
    // Combine cartons into strapped bundles, keeping the longest dimension.
    function bundle(count, l, w, h, label) {
      while (count > 0) {
        const cols = min(3,count);
        add('bundle',label,l,cols*w,min(4,ceil(count/cols))*h);
        count -= 12;
      }
    }
    let estimate;
    if (system === 'reechnye') {
      const [rails,strings,hangers,connectors,locks,caps,joints] = n;
      const [h,b] = options.section;
      const tall = options.crate === '1.3';
      const inner = tall ? 1000 : 450;
      const capacity = floor(floor(1000/(b+2)) * floor(inner/(h+2)) * 1.96);
      const hangerBoxes = ceil(hangers/100);
      const fittings = strings * .00624 + (connectors+locks+joints) * .0004 + caps * .001 + hangerBoxes * .00816;
      const space = rails / capacity + fittings / (3 * inner / 1000);
      const weight = (kg + 2.8 * hangerBoxes) / (tall ? 670 : 590);
      add('crate','Обрешётка ' + options.crate,3050,1150,tall ? 1250 : 800,
        ceil(max(space,weight)),tall ? 2 : 3);
      estimate = 'Обрешётка ' + options.crate + ' — ' + dimensions(items[0]) +
        '. Число мест оцениваем по сечению и количеству реек, объёму комплектующих и массе. На тару оставляем около ' +
        (tall ? 130 : 110) + ' кг. В штабеле показываем до ' + (tall ? 'двух' : 'трёх') + ' ярусов. Вес заказа указан без тары и подвесов.';
    } else if (system === 'grilyato') {
      const [a,b,long,mid,short,,wall,hangers] = n;
      const high = options.high;
      const small = ceil(a/(high?156:208)) + ceil(b/(high?156:208)) + ceil(short/(high?156:208));
      const medium = ceil(mid/(high?90:120));
      // 2 × 603 mm or one 1215 mm carton across; reserve full rows.
      const rows = ceil(small/8) + ceil(medium/7);
      boxes(rows,1,7,135,medium ? 1215 : 1206,'Профили грильято');
      bundle(ceil(long/(high?48:64)),2415,high?90:95,135,'Несущие профили');
      bundle(ceil(wall/50),3020,150,150,'Пристенный уголок');
      bundle(ceil(hangers/100),340,240,100,'Подвесы');
      estimate = 'Короткие профили и поперечины укладываем на палеты, до семи слоёв коробок. Для несущих профилей, уголка и подвесов выделяем отдельные места. Соединители учитываем внутри упаковки профилей. Вес указан без тары, подвесов и соединителей.';
    } else {
      const wide = options.wide;
      const quantity = options.metal ? 18 : 12;
      const height = quantity * 15;
      boxes(ceil(n[0]/quantity),wide ? 2 : 4,floor(1500/height),height,1200,
        options.metal ? 'Кассеты' : 'Плиты');
      bundle(ceil(n[1]/25),3620,150,180,'Несущие профили');
      bundle(ceil(n[2]/50),1200,250,120,'Поперечины 1,2 м');
      if (!wide) bundle(ceil(n[3]/75),600,250,170,'Поперечины 0,6 м');
      bundle(ceil(n.at(-1)/50),3020,150,150,'Пристенный уголок');
      bundle(ceil(n.at(-2)/100),340,240,100,'Подвесы');
      estimate = 'Для оценки берём ' + (options.metal ? '18 кассет' : '12 плит') +
        ' в коробке высотой ' + height + ' мм и по ' + (wide ? 'две коробки' : 'четыре коробки') +
        ' в ряду. Высота палеты без груза — 150 мм. Фактическая упаковка зависит от модели. В весе учтены только профили и уголок.';
    }
    return { items, estimate };
  }

  // First fit in free rectangles. Compare longitudinal and transverse rows.
  function layout(items, body, stack) {
    const fleet = [];
    const footprint = p => p.l*p.w;
    const order = items.slice().sort((a,b) => footprint(b)-footprint(a) || b.h-a.h);
    for (const item of order) {
      if (item.h > body.h || !(item.l <= body.l && item.w <= body.w || item.l <= body.w && item.w <= body.l))
        return { rejected:item };
      let placed = false;
      for (let i=0; i<=fleet.length && !placed; i++) {
        if (!fleet[i]) fleet.push({ cargo:[], free:[{x:0,y:0,...body}], area:0, volume:0 });
        const truck = fleet[i];
        if (stack && item.tiers > 1) {
          const base = truck.cargo.find(p => p.kind===item.kind && !p.covered &&
            p.z + 2*item.h <= min(body.h,item.h*item.tiers));
          if (base) {
            base.covered = true;
            truck.cargo.push({...base,covered:false,z:base.z+item.h});
            placed = true;
          }
        }
        if (!placed) {
          const index = truck.free.findIndex(r => item.l<=r.l && item.w<=r.w || item.w<=r.l && item.l<=r.w);
          if (index < 0) continue;
          const [r] = truck.free.splice(index,1);
          const capacity = (l,w) => floor(r.l/l)*floor(r.w/w);
          const turn = capacity(item.w,item.l) > capacity(item.l,item.w);
          const [l,w] = turn ? [item.w,item.l] : [item.l,item.w];
          truck.cargo.push({...item,l,w,x:r.x,y:r.y,z:0});
          truck.area += l*w;
          if (r.w>w) truck.free.unshift({x:r.x,y:r.y+w,l,w:r.w-w});
          if (r.l>l) truck.free.push({x:r.x+l,y:r.y,l:r.l-l,w:r.w});
          placed = true;
        }
        truck.volume += item.l*item.w*item.h;
      }
    }
    // Centre the group for visibility in the cutaway. This is not an axle-load plan.
    for (const {cargo} of fleet) {
      const dx = floor((body.l-max(...cargo.map(p=>p.x+p.l)))/2);
      const dy = floor((body.w-max(...cargo.map(p=>p.y+p.w)))/2);
      cargo.forEach(p=>{ p.x+=dx; p.y+=dy; });
    }
    return {fleet};
  }
  // Axonometric cutaway. Draw the floor and every occupied footprint to the same scale.
  function illustration(body, cargo, plan) {
    const L=body.l/1000, W=body.w/1000, H=body.h/1000;
    const r = n => +n.toFixed(3);
    const point = (x,y,z=0) => plan ? [r(x),r(y)] : [r(x+.64*y),r(-.29*x+.46*y-z)];
    const pt = a => point(...a).join(' ');
    const rows = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
    const path = (d,fill='none',s='#506072',w=.014) =>
      `<path d="${d}" fill="${fill}" stroke="${s}" stroke-width="${w}"/>`;
    const poly = (a,...style) => path('M'+a.map(pt).join('L')+'Z',...style);
    const line = (a,b,...style) => path('M'+pt(a)+'L'+pt(b),'none',...style);
    const face = (x,y,z,l,w,c,s,t) => poly([[x,y,z],[x+l,y,z],[x+l,y+w,z],[x,y+w,z]],c,s,t);
    const solid = (x,y,z,l,w,h,top,side,front,s='#536476',t=.014) =>
      (plan ? '' : poly([[x,y+w,z],[x+l,y+w,z],[x+l,y+w,z+h],[x,y+w,z+h]],side,s,t)+
      poly([[x,y,z],[x,y+w,z],[x,y+w,z+h],[x,y,z+h]],front,s,t)) +
      face(x,y,z+h,l,w,top,s,t);
    const plane = (x,y,z,side,art) =>
      `<g transform="matrix(${side?'1 -.29':'.64 .46'} 0 1 ${pt([x,y,z])})">${art}</g>`;
    const disc = (x,y,r,c,s='none',w=.013) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
    const steel = ['#edf2f5','#bbc9d5','#94a6b5'];
    const dark = ['#506579','#293f54','#223346'];
    const wood = ['#f5dfc4','#d8b48e','#bc9776','#765d48',.011];
    const glass = 'url(#load-glass)';
    const wheel = (x,y,size=1) => plane(x,y,-.68,true,`<g transform="scale(${size})">`+
      path('M-.56 .04V-.12Q-.48 -.66 .04 -.65Q.57 -.65 .59 -.04','#172b3b')+
      disc(-.07,-.04,.49,'#192938')+disc(0,0,.49,'#354554','#142333',.024)+
      disc(0,0,.404,'#2c3b4a','#5b6976')+disc(0,0,.295,'#e5e9e9','#162c41',.023)+
      disc(0,0,.25,'#889aab')+disc(0,0,.192,'#c7d1d7')+
      rows(10,i=>disc(.213*Math.cos(i*.6283),.213*Math.sin(i*.6283),.025,'#324355'))+
      disc(0,0,.123,'#586e7f')+disc(0,0,.087,'#abb8c0')+'</g>');
    function cab() {
      const y = W/2-1.18;
      if (plan) return solid(-2.87,y,0,2.66,2.36,1,...steel)+
        face(-2.87,y+.06,0,.42,2.24,glass)+face(-2.34,y+.09,0,1.94,2.18,'#fcfdfd')+
        rows(3,i=>line([-.92+i*.18,y+.21],[-.92+i*.18,y+2.15],'#c1cbd2',.05));
      const roof = [[-2.85,y,1.8],[-2.85,y+2.36,1.8],[-2.46,y+2.36,2.47],[-2.46,y,2.47]];
      return wheel(-2.12,y+.32)+
        solid(-2.88,y,-.8,2.65,2.36,.98,...dark)+
        solid(-2.88,y,-.35,2.65,2.36,2.16,...steel)+poly(roof,'#dbe3e9')+
        face(-2.46,y,2.47,2.23,2.36,'#fbfcfc')+
        rows(4,i=>line([-1.85,y+.41+i*.52,2.48],[-.45,y+.41+i*.52,2.48],'#cbd5db',.04))+
        plane(-2.89,y,0,false,
          path('M0 .77V-1.8H2.36V.77Z','#d4dfe8')+
          path('M.07 -1.58H2.29V-.6Q1.18 -.43 .07 -.6Z',glass,'#1b3043',.04)+
          path('M.13 -.72 1.01 -1.5H1.27L.39 -.72Z','#587785','none')+
          path('M0 -.48L2.36 -.48V-.38H0Z','#f4f6f7','none')+
          path('M.17 -.3H2.19L1.86 .65H.5Z','#253b50')+
          rows(6,i=>path('M'+(.25+i*.042)+' '+(-.17+i*.143)+'h'+(1.86-i*.084),'none','#8393a2',.035))+
          path('M0 .38H.37L.43 .56H0ZM2.36 .38H2L1.93 .56H2.36Z','#fffbea')+
          path('M0 .6H.38M1.99 .6H2.36','none','#dda342',.046)+
          path('M.93 .48h.5v.12h-.5Z','#f1f3f1'))+
        plane(-2.88,y+2.36,0,true,
          path('M0 -1.79L.42 -2.47H2.65V.51H1.52Q1.36 -.08 .79 -.08Q.2 -.08 .13 .77H0Z','#f7f9fa')+
          path('M.08 -1.79H1.58V-.16H.13Z','#e7edf1')+
          path('M.15 -1.56H1.49V-.91L.47 -.63H.15Z',glass,'#132b40',.034)+
          path('M.32 -1.5H.67L.2 -.88V-1.27Z','#638291','none')+
          path('M1.69 -1.78H2.47V.18H1.69Z','#f6f9fa','#9dabb8')+
          path('M0 -.35H1.04L1.32 -.59H2.65V-.43H1.39L1.12 -.19H0Z','#1b3853','none')+
          path('M1.52 -.25H2.65','none','#d1a250',.064)+
          path('M1.24 -.76h.24','none','#243d52',.065)+
          path('M.12 -1.45L-.17 -1.34V-.82','none','#273a4d',.045)+
          path('M-.22 -1.37h.18v.48h-.18Z','#324659')+
          path('M1.52 .25H2.63V.67H1.52Z','#aab9c5')+
          path('M1.7 .43H2.44','none','#f8fafc',.037)+
          '<image href="/img/logo/04_gorizont_gold-navy.svg" transform="translate(1.73 -1.35) scale(.004)" width="177" height="34"/>')+
        wheel(-2.08,y+2.39);
    }
    function parcel(p) {
      const [x,y,z,l,w,h]=[p.x,p.y,p.z,p.l,p.w,p.h].map(v=>v/1000);
      let art = '';
      if (p.kind==='crate') {
        art = solid(x,y,z,l,w,h,'#ae9277','#a1876c','#886f5b','#775b44');
        const strips = h>1 ? 6 : ceil(l/.18);
        if (!plan) {
          const boards = h>1?6:4;
          art += rows(boards,i=>solid(x,y,z+i*(h-.128)/(boards-1),l,w,.108,...wood));
          art += rows(ceil(l/.85)+1,i=>solid(x+(l-.097)*i/ceil(l/.85),y+w-.033,z,.097,.046,h,...wood));
          art += rows(ceil(w/.85)+1,i=>solid(x-.012,y+(w-.095)*i/ceil(w/.85),z,.041,.095,h,...wood));
        }
        art += rows(strips,i=>face(x+i*l/strips,y,z+h,l/strips*.67,w,wood[0],wood[3],.009));
        if (h>1 && !plan) art+=line([x,y+w,z+.1],[x+l,y+w,z+h-.1],'#ba9776',.087);
        art += rows(2,i=>face(x,y+i*(w-.061),z+h,l,.061,'#ebcdaa','#876d55',.01));
      } else {
        const a=p.kind==='pallet'?.15:0;
        if(a) {
          art+=solid(x,y,z,l,w,a,...wood);
          if(!plan) art+=rows(2,i=>solid(x-.004,y+w*(.1+.46*i),z+.025,.01,w*.32,.082,...dark));
        }
        art+=solid(x,y,z+a,l,w,h-a,'#f5e4ce','#d7bb99','#c6a786','#876e54',.012);
        if (!plan && a) {
          const layers=round((h-a)/.17);
          art+=rows(layers-1,i=>line([x,y+w,z+a+(i+1)*(h-a)/layers],[x+l,y+w,z+a+(i+1)*(h-a)/layers],'#876e54',.011)+
            line([x,y,z+a+(i+1)*(h-a)/layers],[x,y+w,z+a+(i+1)*(h-a)/layers],'#876e54',.011));
        }
        art+=rows(2,i=>{
          const u=x+l*(.18+i*.63);
          return face(u,y,z+h,.028,w,'#527380','none')+
            (plan?'':line([u,y+w,z+a],[u,y+w,z+h],'#3c5a68',.032));
        });
      }
      if (plan && p.z) {
        art+=disc(x+l/2,y+w/2,.32,'#1b2d42')+
          `<text x="${x+l/2}" y="${y+w/2+.108}" text-anchor="middle" fill="white" font-size=".32" font-family="Arial">×${1+p.z/p.h}</text>`;
      }
      return '<g><title>'+p.label+' · '+dimensions(p)+'</title>'+art+'</g>';
    }
    const rear = L<4.8 ? 1 : min(3,floor((L-1.2)/1.15));
    let frame = plan?'':solid(-1,W*.14,-.69,L+.83,W*.72,.48,...dark)+
      (L>5.9 ? solid(1,W-.29,-.92,L-5.8,.16,.41,...steel) : '')+
      (L>=4.8 ? wheel(.78,W) : '')+rows(rear,i=>wheel(max(.5,L-.87-i*1.12),W))+
      solid(0,0,-.21,L,W,.19,...steel)+
      line([0,W,-.082],[L,W,-.082],'#274058',.091)+
      rows(ceil(L),i=>line([i*L/ceil(L),W,-.082],[(i+.38)*L/ceil(L),W,-.082],'#dda745',.044));
    const grid = rows(ceil(L)-1,i=>line([i+1,0],[i+1,W],'#c3cfd5',.012));
    const bounds = plan ? '' : '<g stroke-dasharray=".084 .067">'+
      face(0,0,H,L,W,'none','#8096a6',.018)+
      [0,L].map(x=>[0,W].map(y=>line([x,y],[x,y,H],'#849ba9',.018)).join('')).join('')+'</g>';
    const pieces = cargo.filter(p=>!plan||!p.covered).sort((a,b)=>b.x-a.x||a.y-b.y||a.z-b.z);
    const shadow = face(-2.95,0,-1.2,L+3,W+.12,'#233c55','none');
    const top = plan ? -.52 : -max(2.6,.29*L+H)-.23;
    const bottom = plan ? W+.52 : .46*max(W,2.4)+2.12;
    const view = [-3.48,top,L+4.04+(plan?0:.64*W),bottom-top].join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
      <defs><linearGradient id="load-glass" x2=".28" y2="1"><stop stop-color="#6b8797"/><stop offset="1" stop-color="#19344d"/></linearGradient>
      <filter id="load-blur" x="-35%" width="170%" y="-70%" height="240%"><feGaussianBlur stdDeviation=".21"/></filter></defs>`+
      '<g opacity=".17" filter="url(#load-blur)">'+shadow+'</g>'+frame+
      face(0,0,0,L,W,'#e7edf0','#51677c',.028)+grid+
      face(0,0,0,L,W,'none','#51677c',.024)+bounds+
      pieces.map(parcel).join('')+cab()+'</svg>';
  }
  const hub = document.querySelector('.calc-hub');
  const root = document.querySelector('#truck-load');
  if (!root || !hub) return;
  const q = s => root.querySelector(s);
  const sizes = [...root.querySelectorAll('[data-size]')];
  const chosen = key => q('[data-'+key+'][aria-pressed=true]').dataset[key];
  const info = q('[data-order]'), nav=q('.load-nav'), notes=q('[data-pack-note]');
  const art=q('.load-art'), stats=q('.load-stats'), details=q('.load-notes');
  let page=0;
  function showError(text) {
    art.textContent = text;
    stats.replaceChildren();
    nav.hidden = true;
    details.hidden = true;
  }
  function update() {
    const section = hub.querySelector('section:not([hidden]) > .rc');
    if (!section) return;
    const system = section.parentElement.id;
    const rail = system==='reechnye';
    const val = name => section.querySelector('[name='+name+']')?.value;
    const bill = section.nzmoBill;
    root.hidden = false;
    q('[data-rail-options]').hidden = !rail;
    info.textContent = '';
    notes.textContent = '';
    q('[data-reset]').disabled=sizes.every(input=>input.value===input.defaultValue);
    if (!bill || section.querySelector('input:invalid')) return showError('Проверьте параметры потолка в калькуляторе выше.');
    if (bill.totals.some(n=>!Number.isFinite(n)||n>1000000) || bill.area>100000 || !Number.isFinite(bill.kg))
      return showError('Для такой партии нужна индивидуальная схема загрузки.');
    const body = {};
    for (const input of sizes) {
      if (!input.validity.valid) return showError(input.parentNode.firstChild.textContent+' кузова — от '+fmt(+input.min)+' до '+fmt(+input.max)+' м. Укажите размер с точностью до миллиметра.');
      body[input.dataset.size]=round(input.valueAsNumber*1000);
    }
    const options = {section:val('sec')?.split('x').map(Number),crate:chosen('crate'),
      high:val('h')==='40',wide:val('module')==='600x1200',metal:val('t')==='металлическая кассета'};
    const {items,estimate} = packages(system,bill,options);
    const stack = rail && chosen('stack')==='1';
    const mass = rail ? 'Вес без подвесов' : 'Профили и уголок';
    info.textContent = 'Заказ на '+fmt(bill.area)+' м² · '+mass.toLowerCase()+' '+fmt(round(bill.kg*10)/10)+' кг';
    if (!items.length) return showError('Недостаточно данных для размещения.');
    if (items.length>2400) return showError('Для такой партии нужна индивидуальная схема загрузки.');
    const {fleet,rejected} = layout(items,body,stack);
    if (rejected) return showError('Нужно больше места. Размер груза «'+rejected.label+'» — '+dimensions(rejected)+'.');
    const groups = new Map();
    items.forEach(p => groups.set(p.label,(groups.get(p.label)||0)+1));
    if (!rail) {
      notes.innerHTML='<h3>Грузовые места</h3>'+Array.from(groups,([key,count])=>'<div><span>'+key+'</span><b>'+fmt(count)+'</b></div>').join('')+
        '<p>Размещаем по полу, без штабелирования.</p>';
    } else if (stack) {
      const levels=min(items[0].tiers,floor(body.h/items[0].h));
      notes.textContent=levels===1 ? 'По высоте проходит только один ярус.' : 'По высоте — до '+levels+' ярусов.';
    }
    if (rail && !stack) notes.textContent = 'Каждая обрешётка стоит на полу.';
    page = max(0,min(page,fleet.length-1));
    const {area,volume,cargo}=fleet[page];
    const plan = chosen('view')==='top';
    art.innerHTML=illustration(body,cargo,plan);
    nav.hidden=fleet.length===1;
    q('[data-shift="-1"]').disabled=page===0;
    q('[data-shift="1"]').disabled=page===fleet.length-1;
    q('[data-page]').textContent='Машина '+(page+1)+' из '+fleet.length;
    const ratio = area/(body.l*body.w);
    const percent = n => (n>0 && n<.001 ? 'менее 0,1' : fmt(round(n*1000)/10))+' %';
    stats.innerHTML='<div><small>Занято пола</small><strong>'+percent(ratio)+'</strong><span class="load-scale"><i style="width:'+ratio*100+'%"></i></span></div>'+
      '<div><small>Объём груза</small><strong>'+fmt(volume/1e9)+' м³</strong><small>'+percent(volume/(body.l*body.w*body.h))+' кузова</small></div>'+
      '<div><small>Грузовых мест</small><strong>'+fmt(cargo.length)+'</strong><small>'+(fleet.length>1?'из '+fmt(items.length)+' в заказе':rail?'в обрешётке':'на полу')+'</small></div>';
    details.hidden=false;
    q('[data-estimate]').textContent=estimate;
  }
  function refresh() { page=0; update(); }
  hub.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-shift')) { page+=Number(button.dataset.shift); update(); return; }
    if (button.hasAttribute('data-reset')) sizes.forEach(el=>el.value=el.defaultValue);
    if (button.closest('.load-toggle')) {
      for (const el of button.parentElement.children) el.setAttribute('aria-pressed',String(el===button));
      if (button.dataset.view) return update();
    }
    refresh();
  });
  hub.addEventListener('input',refresh);
  hub.addEventListener('change',refresh);
  window.addEventListener('hashchange',refresh);
  update();
})();
