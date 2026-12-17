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
    function boxes(count, perLayer, limit, height, span, label) {
      // Rebuild shorter pallets when the user specifies a low body.
      const layers = max(1,min(limit,floor((options.height-150)/height)));
      while (count > 0) {
        const used = min(layers, ceil(count / perLayer));
        add('pallet',label,span,span,150 + height * used);
        items.at(-1).layers = used;
        count -= layers * perLayer;
      }
    }
    // Combine cartons into strapped bundles, keeping the longest dimension.
    function bundle(count, l, w, h, label) {
      while (count > 0) {
        const cols = min(3, count, max(1,floor(options.width/w)));
        const tiers = min(4,max(1,floor(options.height/h)));
        add('bundle',label,l,cols*w,min(tiers,ceil(count/cols))*h);
        count -= cols*tiers;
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
      // Nested V stringers in packs of up to 50. Estimate the fittings by volume.
      const stringVolume = .088 * 3 * (.031 * ceil(strings/50) + .002 * (strings-ceil(strings/50)));
      const fittings = stringVolume + (connectors+locks+joints) * .0004 + caps * .001 + hangerBoxes * .00816;
      const space = rails / capacity + fittings / (3 * inner / 1000);
      const weight = (kg + 2.8 * hangerBoxes) / (tall ? 670 : 590);
      add('crate','Обрешётка ' + options.crate,3050,1150,tall ? 1250 : 800,
        ceil(max(space,weight)),tall ? 2 : 3);
      estimate = 'В одну обрешётку входит до '+fmt(capacity)+' реек сечением '+h+' × '+b+' мм без комплектующих. '+
        'Учитываем место для стрингеров и крепежа. На обрешётку отводим около '+
        (tall ? 130 : 110)+' кг, на содержимое — до '+(tall ? 670 : 590)+' кг. Вес заказа указан без тары и подвесов.';
    } else if (system === 'grilyato') {
      const [a,b,long,mid,short,,wall,hangers] = n;
      const high = options.high;
      const small = ceil(a/(high?156:208)) + ceil(b/(high?156:208)) + ceil(short/(high?156:208));
      const medium = ceil(mid/(high?90:120));
      // Potok alternates the layer orientation. Reserve the overhang on both axes.
      const span = medium ? 1215 : 1200;
      const perLayer = floor(span/603)*floor(span/(high?270:285));
      const rows = ceil(small/perLayer) + ceil(medium/7);
      boxes(rows,1,7,135,span,'Профили грильято');
      bundle(ceil(long/(high?48:64)),2415,high?90:95,135,'Несущие профили');
      bundle(ceil(wall/50),3020,150,150,'Пристенный уголок');
      bundle(ceil(hangers/100),340,240,100,'Подвесы');
      estimate = 'На палете чередуем направление коробок. В слой помещается до '+perLayer+' коробок с профилями 0,6 м'+
        (medium?' или до 7 коробок с профилями 1,2 м. Учитываем выступ коробок за край палеты.':'.')+
        ' Профили 2,4 м, уголок и подвесы размещаем отдельно. Вес указан без тары, подвесов и соединителей.';
    } else {
      const wide = options.wide;
      const quantity = options.metal ? 18 : 12;
      // Default T24 packing pitch in Potok; not a claim about a specific Board cassette.
      const height = quantity * 12;
      boxes(ceil(n[0]/quantity),wide ? 2 : 4,10,height,1200,
        options.metal ? 'Кассеты' : 'Плиты');
      bundle(ceil(n[1]/25),3620,150,180,'Несущие профили');
      bundle(ceil(n[2]/50),1200,250,120,'Поперечины 1,2 м');
      if (!wide) bundle(ceil(n[3]/75),600,250,170,'Поперечины 0,6 м');
      bundle(ceil(n.at(-1)/50),3020,150,150,'Пристенный уголок');
      bundle(ceil(n.at(-2)/100),340,240,100,'Подвесы');
      estimate = 'Для оценки берём ' + (options.metal ? '18 кассет' : '12 плит') +
        ' в коробке. На поддоне высотой 150 мм размещаем до 10 слоёв по ' + (wide ? '2 коробки' : '4 коробки') +
        '. Расчётная высота слоя — '+height+' мм. '+
        (options.hard && !wide ? 'Стандартная плита 600 × 600 × 12 мм весит 1 кг. Плиты — '+fmt(n[0])+' кг. Вместе с профилями и уголком — '+fmt(round((n[0]+kg)*10)/10)+' кг без тары и подвесов.' :
         'Размер упаковки уточним по модели. В весе учтены только профили и уголок.');
    }
    return { items, estimate };
  }

  // First fit in free rectangles. Compare longitudinal and transverse rows.
  function layout(items, body, stack) {
    const fleet = [];
    const footprint = p => p.l*p.w;
    // Place long cartons before short ones to keep full-length strips available.
    const order = items.slice().sort((a,b) => b.l-a.l || footprint(b)-footprint(a) || b.h-a.h);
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
          // Keep both maximal free rectangles. Subtract the footprint from every
          // overlapping candidate before the next placement.
          const spaces = [...truck.free,r];
          truck.free = [];
          for (const s of spaces) {
            const right=s.x+s.l, end=s.y+s.w, x2=r.x+l, y2=r.y+w;
            if (s.x>=x2 || s.y>=y2 || right<=r.x || end<=r.y) {
              truck.free.push(s);
              continue;
            }
            if (s.x<r.x) truck.free.push({...s,l:r.x-s.x});
            if (s.y<r.y) truck.free.push({...s,w:r.y-s.y});
            if (x2<right) truck.free.push({...s,x:x2,l:right-x2});
            if (y2<end) truck.free.push({...s,y:y2,w:end-y2});
          }
          truck.free = truck.free.filter((a,j,all)=>!all.some((b,k)=>k!==j &&
            a.x>=b.x && a.y>=b.y && a.x+a.l<=b.x+b.l && a.y+a.w<=b.y+b.w &&
            (k<j || footprint(a)<footprint(b)))).sort((a,b)=>a.x-b.x || a.y-b.y);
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
      const y=W/2-1.18;
      const decal=(name,x,y,scale)=>`<image href="/img/logo/${name}.svg" transform="translate(${x} ${y}) scale(${scale})" width="177" height="34"/>`;
      if (plan) return '<g transform="translate(-3.1 '+y+')">'+
        path('M0 .33Q0 0 .48 0H2.9V2.36H.48Q0 2.36 0 2.03Z','#1b2d42')+
        path('M.13 .21Q.55 -.05 1.8 .07H2.8V2.29H1.8Q.55 2.41 .13 2.15Z',glass)+
        path('M.48 .23Q1.05 0 2.87 .04V2.32Q1.05 2.36 .48 2.13Z','#f4f7f9')+
        path('M.56 .41L2.87 .14M.56 1.95L2.87 2.22','none','#acbdc8',.06)+
        decal('04_gorizont_gold-navy',1,.98,.009)+'</g>';
      // Convex wind deflector, wraparound glass and a continuous navy side skirt.
      const edge='#334a5e', navy='#122b45', gold='#d8a64d';
      const mirror=path('M0 0l-.22 -.1q-.1 -.04 -.1 .08v.47l.29 .16','none',edge,.05)+
        path('M-.42 -.15q.24 -.09 .25 .09v.51q-.06 .09 -.25 .02Z',navy,edge)+
        path('M-.41 .29h.21','none',gold,.032);
      const roof=plane(-3.1,y,0,true,
        path('M.23 -1.66C.58 -2.49 1.42 -2.86 2.84 -2.78L4.35 -1.257C2.93 -1.337 2.09 -.967 1.74 -.137Z','url(#load-pearl)',edge)+
        rows(2,i=>path('M'+(.51+i*1.12)+' '+(-1.65+i*1.13)+'q.63 -.96 2.27 -.93','none','#aabcc9',.045))+
        path('M1.3 -2.04l.62 -.18 .49 .49 -.65 .16Z','#94aaba','#d3dee6',.04));
      const front=plane(-3.10,y,0,false,
        path('M0 -.53L.35 -1.9H2.71L2.36 -.53Z',glass,edge)+
        path('M.23 -.72L.53 -1.78H1.22L.61 -.7Z','#7191a4','none')+
        path('M.76 -.7L1.39 -1.78H1.51L.87 -.70Z','#6a879b','none')+
        path('M.16 -.58l.88 -.2m.06 .18l.92 -.2','none','#152b40',.028)+
        path('M.35 -1.93H2.71L2.65 -1.77H.30Z',navy,edge)+
        rows(5,i=>path('M'+(.46+i*.48)+' -1.83h.16','none','#ffda8f',.034))+
        path('M0 -.58Q1.15 -.45 2.36 -.58V.65Q2.32 .83 2.07 .83H.3Q.04 .83 0 .65Z','url(#load-paint)',edge)+
        path('M0 -.55Q1.17 -.32 2.36 -.55V-.29Q1.18 -.09 0 -.29Z','#ecf2f5','none')+
        path('M.19 -.18Q1.17 -.02 2.18 -.18L1.84 .69H.52Z','#0a1c2c','#94a9bb',.036)+
        rows(5,i=>path('M'+(.27+i*.061)+' '+(-.074+i*.149)+'q'+(.91-i*.061)+' .13 '+(1.82-i*.122)+' 0','none','#516c85',.052))+
        path('M.02 .06L.35 .17L.43 .34L.04 .23ZM2.34 .06L2.01 .17L1.93 .34L2.32 .23Z','#f2fbff','#85afc7',.024)+
        path('M.05 .31L.35 .4M2.31 .31L2.01 .4','none',gold,.052)+
        path('M.02 .62Q1.15 .85 2.34 .62','none','#91a3b4',.05)+
        path('M.93 .54h.51v.105H.93Z','#e7eef4')+
        '<image href="/img/logo/01_znak_solid_gold.svg" transform="translate(.93 -.51) scale(.0049)" width="100" height="62"/>');
      const side=plane(-3.1,y+2.36,0,true,
        path('M0 -.54L.23 -1.66Q.69 -2.81 2.84 -2.78L2.96 -1.78V.65H1.62C1.58 -.23 .36 -.3 .24 .69H0Z','url(#load-paint)',edge)+
        path('M.19 -1.56Q.73 -2.26 2.08 -2.29L2.83 -2.31L2.92 -1.87Q1.4 -1.98 .19 -1.56Z','#244963','none')+
        path('M.3 -1.67Q1.1 -2.54 2.79 -2.46','none',gold,.047)+
        path('M.09 -.56L.29 -1.56Q.67 -1.74 1.53 -1.76L1.51 -.94L.46 -.54Z',glass,'#071c31',.046)+
        path('M.17 -.66L.35 -1.47L.84 -1.6L.33 -.68Z','#7794a7','none')+
        path('M.31 -1.51L.6 -.63','none',navy,.035)+
        path('M1.63 -1.77V.15M2.83 -1.78V.17','none','#738ea3',.02)+
        path('M0 -.53L.52 -.5L1.54 -.86V-.44L.72 -.2H0Z','#f4f7fa','none')+
        path('M0 -.21H.71L1.56 -.5L1.95 -.84L2.19 -.73L2.88 -1.22V-.86L2.21 -.37L1.98 -.49L1.53 -.21L.72 -.12H0Z',gold,'none')+
        path('M1.17 -.65h.26','none',navy,.054)+
        decal('04_gorizont_gold-white',1.72,-1.62,.006)+
        path('M1.68 .03H2.94V.58H1.68Z','#2e4b64')+
        rows(2,i=>path('M1.78 '+(.21+.21*i)+'h.68','none','#b7c8d3',.044))+
        path('M.23 .53C.3 -.24 1.48 -.32 1.62 .53','none','#9bacb9',.068)+
        '<g transform="translate(.29 -1.47)">'+mirror+'</g>');
      return wheel(-2.16,y+.28)+solid(-2.96,y,-.68,2.77,2.34,.9,...dark)+
        plane(-2.85,y,1.61,true,mirror)+roof+front+side+wheel(-2.16,y+2.39);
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
          const layers=p.layers;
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
    const top = plan ? -.52 : -max(3.2,.29*L+H)-.23;
    const bottom = plan ? W+.52 : .46*max(W,2.4)+2.12;
    const view = [-3.9,top,L+4.46+(plan?0:.64*W),bottom-top].join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
      <defs>
      <linearGradient id="load-paint" x2=".28" y2="1"><stop stop-color="#41667e"/><stop offset=".37" stop-color="#203e59"/><stop offset="1" stop-color="#10263e"/></linearGradient>
      <linearGradient id="load-pearl" x2=".38" y2=".75"><stop stop-color="#bdcbd5"/><stop offset=".48" stop-color="#f8fbfc"/><stop offset="1" stop-color="#cfdce6"/></linearGradient>
      <linearGradient id="load-glass" x2=".28" y2="1"><stop stop-color="#6b8797"/><stop offset="1" stop-color="#19344d"/></linearGradient>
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
  const info = q('[data-order]'), nav=q('.load-fleet'), notes=q('[data-pack-note]');
  const art=q('.load-art'), stats=q('.load-stats'), details=q('.load-help');
  const dialog=q('.load-modal');
  details.addEventListener('click',()=>dialog.showModal());
  q('[data-dismiss]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if (event.target===dialog) dialog.close();
  });
  const plurals = new Intl.PluralRules('ru');
  const machines = n => fmt(n)+' '+({one:'машина',few:'машины',many:'машин'})[plurals.select(n)];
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
    if (rail && !bill.totals[0]) return showError('Для этой площади расчёт даёт 0 реек. Уточните количество и длину реек.');
    const options = {height:body.h,width:body.w,hard:val('t')==='минераловолоконная',section:val('sec')?.split('x').map(Number),crate:chosen('crate'),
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
    if (!nav.hidden) {
      const first=fleet[0].cargo.length;
      q('[data-fleet-count]').textContent='На весь заказ — '+machines(fleet.length);
      q('[data-fleet-extra]').textContent='В первой машине — '+fmt(first)+' из '+fmt(items.length)+' грузовых мест. '+
        (plurals.select(fleet.length-1)==='one'?'Нужна':'Нужны')+' ещё '+machines(fleet.length-1)+'.';
    }
    q('[data-shift="-1"]').disabled=page===0;
    q('[data-shift="1"]').disabled=page===fleet.length-1;
    q('[data-page]').textContent='Машина '+(page+1)+' из '+fleet.length;
    const ratio = area/(body.l*body.w);
    const percent = n => (n>0 && n<.001 ? 'менее 0,1' : fmt(round(n*1000)/10))+' %';
    stats.innerHTML='<div><small>Занято пола</small><strong>'+percent(ratio)+'</strong><span class="load-scale"><i style="width:'+ratio*100+'%"></i></span></div>'+
      '<div><small>Объём груза</small><strong>'+fmt(volume/1e9)+' м³</strong><small>'+percent(volume/(body.l*body.w*body.h))+' кузова</small></div>'+
      '<div><small>Грузовых мест</small><strong>'+fmt(cargo.length)+'</strong><small>'+(fleet.length>1?'из '+fmt(items.length)+' в заказе':rail?'в обрешётке':'на полу')+'</small></div>';
    details.hidden=false;
    q('[data-estimate]').textContent=estimate.replace(/ (кг|мм|м)(?=[\s,.]|$)/gu,'\u00a0$1');
    q('[data-modal-order]').textContent=(info.textContent+' · '+machines(fleet.length)).replace(/ (кг|м²|машин)/g,'\u00a0$1');
    const packs=new Map();
    items.forEach(item=>{
      const key=item.label+dimensions(item);
      if (!packs.has(key)) packs.set(key,{item,count:0});
      packs.get(key).count++;
    });
    q('[data-packages]').innerHTML=Array.from(packs.values(),({item,count})=>
      '<tr><th scope="row">'+item.label+'</th><td>'+dimensions(item).replace(' мм','')+'</td><td>'+fmt(count)+'</td></tr>').join('');
    q('[data-modal-page]').textContent=fleet.length>1 ? q('[data-page]').textContent : 'Сколько места займёт груз';
    const floorSize=body.l*body.w/1e6;
    q('[data-modal-fill]').textContent='На полу занято '+fmt(area/1e6)+' из '+fmt(floorSize)+' м² ('+percent(ratio)+'). '+
      (stack?'У штабеля считаем площадь основания один раз. ':'')+
      'Объём всех мест в этой машине — '+fmt(volume/1e9)+' из '+fmt(floorSize*body.h/1000)+' м³. Учитываем внешние размеры упаковки.';
  }
  function refresh() { page=0; update(); }
  hub.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if (!button || button===details || dialog.contains(button)) return;
    if (button.hasAttribute('data-shift')) { page+=Number(button.dataset.shift); update(); return; }
    if (button.hasAttribute('data-reset')) sizes.forEach(el=>el.value=el.defaultValue);
    if (button.closest('.load-toggle')) {
      for (const el of button.parentElement.children) el.setAttribute('aria-pressed',String(el===button));
      if (button.dataset.view) return update();
    }
    refresh();
  });
  hub.addEventListener('input',refresh);
  hub.addEventListener('change',update);
  window.addEventListener('hashchange',refresh);
  update();
})();
