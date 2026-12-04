const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
    const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
    const oneDecimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
    const percent = value => `${oneDecimal.format(value)}%`;
    const safe = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

    function setTheme(theme) {
      document.body.classList.toggle("dark", theme === "dark");
      document.querySelectorAll(".theme-toggle").forEach(button => {
        const dark = theme === "dark";
        button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
        button.innerHTML = `${dark ? "☼" : "◐"} <span>${dark ? "Light mode" : "Dark mode"}</span>`;
      });
      try { localStorage.setItem("campustown-theme", theme); } catch (_) {}
    }
    let savedTheme = "light";
    try { savedTheme = localStorage.getItem("campustown-theme") || "light"; } catch (_) {}
    setTheme(savedTheme);
    document.querySelectorAll(".theme-toggle").forEach(button => button.addEventListener("click", () => setTheme(document.body.classList.contains("dark") ? "light" : "dark")));

    function bars(items, value, formatter, maxValue, highlight) {
      const max = maxValue ?? Math.max(...items.map(value));
      return `<div class="bar-list">${items.map(item => {
        const isHighlight = highlight(item);
        return `<div class="bar-row ${isHighlight ? "highlight" : ""}">
          <span class="bar-label" title="${safe(item.label || item.campus)}">${safe(item.label || item.campus)}</span>
          <span class="bar-track"><span class="bar" style="display:block;width:${Math.max(1, value(item) / max * 100)}%"></span></span>
          <span class="bar-value">${formatter(value(item))}</span>
        </div>`;
      }).join("")}</div>`;
    }

    function tableRows(items, cells) { return items.map(item => `<tr>${cells(item).map((cell, i) => `<td class="${i > 0 ? "num" : ""}">${cell}</td>`).join("")}</tr>`).join(""); }
    function setAnswer(id, text) { document.querySelector(`#${id}`).innerHTML = `<span class="badge">A</span><span>${text}</span>`; }

    function renderQ1(data) {
      const top = data.q1[0];
      setAnswer("q1-answer", `<strong>${safe(top.label)}</strong> has the highest median sale price at <strong>${money.format(top.median)}</strong>. All ${data.q1.length} city medians are shown below.`);
      document.querySelector("#q1-chart").innerHTML = bars(data.q1, item => item.median, money.format, null, item => item === top);
      document.querySelector("#q1-table").innerHTML = tableRows(data.q1, item => [safe(item.label), whole.format(item.sales), money.format(item.median)]);
    }

    function renderQ2(data) {
      const top = data.q2[0];
      setAnswer("q2-answer", `<strong>${safe(top.label)}</strong> has the largest mean-to-median gap: mean <strong>${money.format(top.mean)}</strong> versus median <strong>${money.format(top.median)}</strong>, or <strong>${percent(top.gapPercent)}</strong> above its median. A small number of higher sale prices stretch the upper tail and pull the mean upward.`);
      const sortedByMean = [...data.q2].sort((a, b) => b.mean - a.mean || a.label.localeCompare(b.label));
      const max = Math.max(...sortedByMean.map(item => item.mean));
      document.querySelector("#q2-chart").innerHTML = `<div class="bar-list">${sortedByMean.map(item => `<div class="bar-row ${item === top ? "highlight" : ""}"><span class="bar-label">${safe(item.label)}</span><span style="display:grid;gap:4px"><span class="bar-track"><span class="bar" style="display:block;width:${item.mean/max*100}%"></span></span><span class="bar-track"><span class="bar" style="display:block;width:${item.median/max*100}%;background:var(--gold)"></span></span></span><span class="bar-value">${money.format(item.mean)}<br><span style="color:#b27632">${money.format(item.median)}</span></span></div>`).join("")}</div>`;
      document.querySelector("#q2-table").innerHTML = tableRows(data.q2, item => [safe(item.label), money.format(item.mean), money.format(item.median), percent(item.gapPercent)]);
    }

    function renderQ3(data) {
      const moved = data.q3Movers;
      const descriptions = moved.map(item => `<strong>${safe(item.label)}</strong> ${item.rankChange > 0 ? `fell ${item.rankChange} ${item.rankChange === 1 ? "place" : "places"}` : `rose ${Math.abs(item.rankChange)} ${Math.abs(item.rankChange) === 1 ? "place" : "places"}`} (${item.allRank} → ${item.validRank})`).join("; ");
      setAnswer("q3-answer", `${moved.length} cities change rank: ${descriptions}. The other ${data.q3.length - moved.length} keep the same position.`);
      document.querySelector("#q3-chart").innerHTML = `<div class="rank-shift-chart" role="img" aria-label="Rank comparison for all cities, connecting all-rows rank to valid-price rank">${data.q3.map(item => {
        const from=(item.allRank-.5)/18*100, to=(item.validRank-.5)/18*100, start=Math.min(from,to), width=Math.max(.7,Math.abs(to-from));
        return `<div class="rank-shift-row ${item.rankChange?"changed":""}"><span class="rank-shift-name" title="${safe(item.label)}">${safe(item.label)}</span><span class="rank-shift-track"><span class="rank-connector" style="left:${start}%;width:${width}%"></span><span class="rank-mark" style="left:${from}%" title="All rows: rank ${item.allRank}"></span><span class="rank-mark valid" style="left:${to}%" title="Valid price: rank ${item.validRank}"></span></span><span class="rank-shift-value">${item.allRank} → ${item.validRank}</span></div>`;
      }).join("")}</div>`;
      document.querySelector("#q3-table").innerHTML = data.q3.map(item => `<tr><td>${safe(item.label)}</td><td>${item.allRank}</td><td>${item.validRank}</td><td class="${item.rankChange ? "mover" : ""}">${item.rankChange > 0 ? `↓ ${item.rankChange}` : item.rankChange < 0 ? `↑ ${Math.abs(item.rankChange)}` : "—"}</td><td>${money.format(item.allMean)}</td><td>${money.format(item.validMean)}</td></tr>`).join("");
    }

    function renderQ4(data) {
      const up = data.q4.filter(item => item.changePercent > 0).length;
      const down = data.q4.filter(item => item.changePercent < 0);
      const leader = data.q4[0];
      setAnswer("q4-answer", `<strong>${safe(leader.campus)}</strong> had the largest increase: <strong>${percent(leader.changePercent)}</strong> (${money.format(leader.median2024)} to ${money.format(leader.median2025)}). ${up} campus areas increased; ${down.length} decreased: ${down.map(item => `<strong>${safe(item.campus)}</strong> (${percent(item.changePercent)})`).join(", ")}.`);
      const values = data.q4.flatMap(item => [item.median2024, item.median2025]);
      const min = Math.floor(Math.min(...values) / 100000) * 100000;
      const max = Math.ceil(Math.max(...values) / 100000) * 100000;
      const position=value=>(value-min)/(max-min||1)*100;
      document.querySelector("#q4-chart").innerHTML = `<div class="change-chart" role="img" aria-label="Campus area median sale prices in 2024 and 2025; dots show the two medians and labels show percent change">${data.q4.map(item=>{
        const x24=position(item.median2024),x25=position(item.median2025),left=Math.min(x24,x25),width=Math.max(.6,Math.abs(x25-x24));
        const down=item.changePercent<0;
        return `<div class="change-row"><span class="change-name" title="${safe(item.campus)}">${safe(item.campus)}</span><span class="change-track"><span class="change-segment ${down?"down":""}" style="left:${left}%;width:${width}%"></span><span class="change-mark" style="left:${x24}%" title="2024 median: ${money.format(item.median2024)}"></span><span class="change-mark new ${down?"down":""}" style="left:${x25}%" title="2025 median: ${money.format(item.median2025)}"></span></span><span class="change-value ${down?"down":""}">${percent(item.changePercent)}</span></div>`;
      }).join("")}</div><div class="change-axis"><span>${money.format(min)} · 2024/25 median scale</span><span>${money.format(max)}</span></div>`;
      document.querySelector("#q4-table").innerHTML = tableRows(data.q4, item => [safe(item.campus), money.format(item.median2024), money.format(item.median2025), percent(item.changePercent)]);
    }

    function renderQ5(data) {
      const fastest = [...data.q5].sort((a,b) => a.medianDays-b.medianDays || a.campus.localeCompare(b.campus))[0];
      const slowest = data.q5[0];
      setAnswer("q5-answer", `<strong>${safe(slowest.campus)}</strong> is slowest at a median of <strong>${oneDecimal.format(slowest.medianDays)} days</strong>; <strong>${safe(fastest.campus)}</strong> is fastest at <strong>${oneDecimal.format(fastest.medianDays)} days</strong>. Medians use only sales with both list and contract dates.`);
      document.querySelector("#q5-chart").innerHTML = bars(data.q5, item => item.medianDays, value => `${oneDecimal.format(value)} days`, null, item => item === slowest || item === fastest);
      document.querySelector("#q5-table").innerHTML = tableRows(data.q5, item => [safe(item.campus), whole.format(item.sales), `${oneDecimal.format(item.medianDays)} days`]);
    }

    function renderQ6(data) {
      const high = data.q6[0], low = data.q6[data.q6.length-1];
      setAnswer("q6-answer", `<strong>${safe(high.campus)}</strong> has the highest burden at <strong>${percent(high.taxPercent)}</strong>; <strong>${safe(low.campus)}</strong> is lowest at <strong>${percent(low.taxPercent)}</strong>. Each figure is total qualifying annual tax divided by total sale price for the same included sales.`);
      document.querySelector("#q6-chart").innerHTML = bars(data.q6, item => item.taxPercent, percent, null, item => item === high || item === low);
      document.querySelector("#q6-table").innerHTML = tableRows(data.q6, item => [safe(item.campus), whole.format(item.sales), money.format(item.taxTotal), money.format(item.saleTotal), percent(item.taxPercent)]);
    }

    function renderInsights(data) {
      const repeated=data.addressRepeats;
      const featured=repeated.find(item=>item.address==="456 E Beaver Ave"&&item.city==="State College")||repeated[0];
      document.querySelector("#repeat-group-count").textContent=whole.format(repeated.length);
      document.querySelector("#repeat-row-count").textContent=whole.format(data.addressRepeatSales);
      document.querySelector("#repeat-excess-count").textContent=whole.format(data.addressExcessSales);
      document.querySelector("#repeat-excess-eligible").textContent=whole.format(data.addressExcessEligibleSales);
      document.querySelector("#featured-repeat-address").textContent=featured.address;
      document.querySelector("#featured-repeat-count").textContent=whole.format(featured.eligibleSales);
      document.querySelector("#featured-repeat-min").textContent=money.format(featured.minPrice);
      document.querySelector("#featured-repeat-max").textContent=money.format(featured.maxPrice);
      document.querySelector("#median-winner").textContent=`${data.q1[0].label} (${money.format(data.q1[0].median)})`;
      document.querySelector("#dated-sales-count").textContent=whole.format(data.q5.reduce((sum,item)=>sum+item.sales,0));
      document.querySelector("#repeat-address-table").innerHTML=repeated.map(item=>`<tr><td>${safe(item.address)}</td><td>${safe(item.city)}, ${safe(item.state)}</td><td class="num">${whole.format(item.sales)}</td><td class="num">${whole.format(item.eligibleSales)}</td><td class="num">${item.eligibleSales?`${money.format(item.minPrice)}–${money.format(item.maxPrice)}`:"No eligible prices"}</td></tr>`).join("");
      document.querySelector("#repeat-median-table").innerHTML=data.addressMedianEffect.map(item=>{const delta=item.medianChange===0?"$0":`${item.medianChange>0?"+":"−"}${money.format(Math.abs(item.medianChange))}`;return `<tr><td>${safe(item.label)}</td><td class="num">${whole.format(item.repeatedAddressGroups)}</td><td class="num">${whole.format(item.sales)} / ${whole.format(item.dedupedSales)}</td><td class="num">${money.format(item.median)}</td><td class="num">${money.format(item.dedupedMedian)}</td><td class="num">${delta}</td></tr>`;}).join("");
      document.querySelector("#median-effects-copy").textContent=data.addressMedianEffect.map(item=>`${item.label}: ${money.format(item.median)} to ${money.format(item.dedupedMedian)} (${item.medianChange===0?"unchanged":`${item.medianChange>0?"+":"−"}${money.format(Math.abs(item.medianChange))}`})`).join("; ")+".";
    }

    const dashboardDefaults = {campus:"all",city:"all",year:"all",beds:"all",priceMin:"10000",priceMax:"5000000",livingMin:null,livingMax:null,garage:"any",basement:"any",fireplace:"any",compareA:null,compareB:null};
    let dashboardSort={key:"median",direction:"desc"}, dashboardRows=[], townMap=null, townMarkers=[];

    function setDashboardOptions(rows){
      const cities=[...new Set(rows.map(row=>row.cityKey))].sort((a,b)=>a.localeCompare(b));
      const campuses=[...new Set(rows.map(row=>row.university))].sort((a,b)=>a.localeCompare(b));
      const years=[...new Set(rows.map(row=>row.saleYear).filter(Number.isFinite))].sort((a,b)=>a-b);
      const beds=[...new Set(rows.map(row=>row.beds).filter(Number.isFinite))].sort((a,b)=>a-b);
      const fill=(selector,values,label,format=value=>value)=>{const el=document.querySelector(selector);el.innerHTML=`<option value="all">${safe(label)}</option>`+values.map(value=>`<option value="${safe(value)}">${safe(format(value))}</option>`).join("");};
      fill("#filter-campus",campuses,"All campus areas");fill("#filter-city",cities,"All cities");fill("#filter-year",years,"All years");fill("#filter-beds",beds,"Any bedroom count",v=>`${v} ${v===1?"bedroom":"bedrooms"}`);
      ["#compare-city-a","#compare-city-b"].forEach(selector=>{document.querySelector(selector).innerHTML=cities.map(city=>`<option value="${safe(city)}">${safe(city)}</option>`).join("");});
      dashboardDefaults.compareA=cities[0]||null;dashboardDefaults.compareB=cities[1]||cities[0]||null;
      const areas=rows.map(row=>row.livingArea).filter(Number.isFinite),lo=Math.floor(Math.min(...areas)),hi=Math.ceil(Math.max(...areas));
      ["#living-min-number","#living-min-slider"].forEach(sel=>{const el=document.querySelector(sel);el.min=lo;el.max=hi;el.value=lo;});
      ["#living-max-number","#living-max-slider"].forEach(sel=>{const el=document.querySelector(sel);el.min=lo;el.max=hi;el.value=hi;});
      dashboardDefaults.livingMin=lo;dashboardDefaults.livingMax=hi;
      return {cities,lo,hi};
    }
    function dashboardState(){return {campus:document.querySelector("#filter-campus").value,city:document.querySelector("#filter-city").value,year:document.querySelector("#filter-year").value,beds:document.querySelector("#filter-beds").value,priceMin:document.querySelector("#filter-price-min").value,priceMax:document.querySelector("#filter-price-max").value,livingMin:document.querySelector("#living-min-number").value,livingMax:document.querySelector("#living-max-number").value,garage:document.querySelector("#filter-garage").value,basement:document.querySelector("#filter-basement").value,fireplace:document.querySelector("#filter-fireplace").value,compareA:document.querySelector("#compare-city-a").value,compareB:document.querySelector("#compare-city-b").value};}
    function restoreDashboard(options){
      const q=new URLSearchParams(location.search), state={...dashboardDefaults};
      const keys={campus:"campus",city:"city",year:"year",beds:"beds",pmin:"priceMin",pmax:"priceMax",lmin:"livingMin",lmax:"livingMax",garage:"garage",basement:"basement",fireplace:"fireplace",a:"compareA",b:"compareB"};
      Object.entries(keys).forEach(([param,key])=>{if(q.has(param))state[key]=q.get(param);});
      const set=(selector,value)=>{const el=document.querySelector(selector);if([...el.options].some(option=>option.value===String(value)))el.value=String(value);};
      set("#filter-campus",state.campus);set("#filter-city",state.city);set("#filter-year",state.year);set("#filter-beds",state.beds);set("#filter-garage",state.garage);set("#filter-basement",state.basement);set("#filter-fireplace",state.fireplace);set("#compare-city-a",state.compareA);set("#compare-city-b",state.compareB);
      document.querySelector("#filter-price-min").value=state.priceMin;document.querySelector("#filter-price-max").value=state.priceMax;
      const lo=n=>Math.max(options.lo,Math.min(options.hi,Number(n)||options.lo)), hi=n=>Math.max(options.lo,Math.min(options.hi,Number(n)||options.hi));
      const min=lo(state.livingMin),max=hi(state.livingMax);
      document.querySelector("#living-min-number").value=min;document.querySelector("#living-min-slider").value=min;document.querySelector("#living-max-number").value=max;document.querySelector("#living-max-slider").value=max;
    }
    function currentFilter(ignoreCity=false){
      const s=dashboardState(), min=Number(s.priceMin),max=Number(s.priceMax),lo=Number(s.livingMin),hi=Number(s.livingMax),year=s.year==="all"?null:Number(s.year),beds=s.beds==="all"?null:Number(s.beds);
      return row=>{
        if(min>max||row.price<10000||row.price>5000000||row.price<min||row.price>max)return false;
        if(s.campus!=="all"&&row.university!==s.campus)return false;
        if(!ignoreCity&&s.city!=="all"&&row.cityKey!==s.city)return false;
        if(year!==null&&row.saleYear!==year)return false;if(beds!==null&&row.beds!==beds)return false;
        if(!Number.isFinite(row.livingArea)||row.livingArea<lo||row.livingArea>hi)return false;
        for(const [key,value] of [["garage",s.garage],["basement",s.basement],["fireplace",s.fireplace]]){if(value==="any")continue;const observed=row[key];if(value==="unknown"?observed!==null:observed!==Number(value))return false;}
        return true;
      };
    }
    function filteredRows(ignoreCity=false){const fn=currentFilter(ignoreCity);return dashboardRows.filter(fn);}
    function cityGroups(rows){const map=new Map();rows.forEach(row=>{if(!map.has(row.cityKey))map.set(row.cityKey,[]);map.get(row.cityKey).push(row);});return [...map].map(([city,sales])=>({city,campus:sales[0].university,sales:sales.length,median:median(sales.map(row=>row.price))}));}
    function saveFiltersToUrl(){
      const s=dashboardState(),q=new URLSearchParams(),keys={campus:"campus",city:"city",year:"year",beds:"beds",priceMin:"pmin",priceMax:"pmax",livingMin:"lmin",livingMax:"lmax",garage:"garage",basement:"basement",fireplace:"fireplace",compareA:"a",compareB:"b"};
      Object.entries(keys).forEach(([key,param])=>{if(s[key]!==String(dashboardDefaults[key]??""))q.set(param,s[key]);});
      const query=q.toString();history.replaceState(null,"",`${location.pathname}${query?`?${query}`:""}${location.hash}`);
      document.querySelector("#share-status").textContent=query?"Filter settings are saved in this page address.":"Default view · change a filter to create a shareable address.";
    }
    function renderFilterTable(groups){
      groups.sort((a,b)=>{const x=a[dashboardSort.key],y=b[dashboardSort.key],n=typeof x==="string"?x.localeCompare(y):((x??-Infinity)-(y??-Infinity));return n*(dashboardSort.direction==="asc"?1:-1);});
      document.querySelector("#explore-table-body").innerHTML=groups.length?groups.map(item=>`<tr><td>${safe(item.city)}</td><td>${safe(item.campus)}</td><td class="num">${whole.format(item.sales)}</td><td class="num">${money.format(item.median)}</td></tr>`).join(""):`<tr><td colspan="4" class="status">No cities match these filters. Try widening the range or resetting a filter.</td></tr>`;
      document.querySelectorAll(".sort-button").forEach(button=>{const active=button.dataset.sort===dashboardSort.key,th=button.closest("th");th.setAttribute("aria-sort",active?(dashboardSort.direction==="asc"?"ascending":"descending"):"none");button.setAttribute("aria-pressed",String(active));const path=button.querySelector("path");if(path)path.setAttribute("d",active?(dashboardSort.direction==="asc"?"M5 10l3-3 3 3":"M5 6l3 3 3-3"):"M5 6l3-3 3 3M5 10l3 3 3-3");});
    }
    function renderCompare(){const s=dashboardState(),groups=cityGroups(filteredRows(true)),map=new Map(groups.map(item=>[item.city,item]));document.querySelector("#comparison-results").innerHTML=[s.compareA,s.compareB].map((city,i)=>{const item=map.get(city);return `<div class="compare-card"><h4>${safe(city||`City ${i+1}`)}</h4>${item?`<span>Median sale price</span><strong>${money.format(item.median)}</strong><span>Matching sales</span><strong>${whole.format(item.sales)}</strong>`:"<span>No matching sales in the current shared filters.</span>"}</div>`;}).join("");}
    function renderMap(rows){
      const node=document.querySelector("#town-map");if(!node)return;if(!window.L){node.innerHTML='<p class="empty-state">The interactive map could not load. Use the city filter or results table instead.</p>';return;}
      if(!townMap){townMap=L.map(node,{scrollWheelZoom:false}).setView([39.5,-96.5],4);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(townMap);}
      townMarkers.forEach(marker=>marker.remove());townMarkers=[];const selected=dashboardState().city,agg=new Map();
      rows.forEach(row=>{if(!Number.isFinite(row.latitude)||!Number.isFinite(row.longitude))return;if(!agg.has(row.cityKey))agg.set(row.cityKey,{lat:[],lon:[],count:0,campus:row.university});const a=agg.get(row.cityKey);a.lat.push(row.latitude);a.lon.push(row.longitude);a.count++;});
      const points=[];agg.forEach((a,city)=>{const lat=median(a.lat),lon=median(a.lon),active=city===selected,m=L.circleMarker([lat,lon],{radius:active?9:6,color:active?"#b76e20":"#0d5e4a",weight:2,fillColor:active?"#e5a34a":"#4eab8c",fillOpacity:.9}).addTo(townMap);m.bindPopup(`<strong>${safe(city)}</strong><br>${safe(a.campus)}<br>${whole.format(a.count)} matching sales<br><button type="button" class="map-select-city" data-city="${safe(city)}">Filter to this city</button>`);m.on("popupopen",event=>{const button=event.popup.getElement().querySelector(".map-select-city");if(button)button.addEventListener("click",()=>{document.querySelector("#filter-campus").value="all";document.querySelector("#filter-city").value=city;renderDashboard();});});townMarkers.push(m);points.push([lat,lon]);});
      if(points.length>1&&!selected)townMap.fitBounds(points,{padding:[22,22],maxZoom:5});else if(points.length===1)townMap.setView(points[0],6);else if(selected&&agg.has(selected)){const a=agg.get(selected);townMap.setView([median(a.lat),median(a.lon)],7);}else if(!points.length)townMap.setView([39.5,-96.5],4);setTimeout(()=>townMap.invalidateSize(),0);
    }
    function renderDashboard(){
      if(!document.querySelector("#explore-dashboard")||!dashboardRows.length)return;saveFiltersToUrl();const rows=filteredRows(),groups=cityGroups(rows),prices=rows.map(row=>row.price),days=rows.map(row=>row.daysOnMarket).filter(Number.isFinite);
      document.querySelector("#filtered-count").textContent=whole.format(rows.length);document.querySelector("#filtered-median").textContent=prices.length?money.format(median(prices)):"—";document.querySelector("#filtered-days").textContent=days.length?`${oneDecimal.format(median(days))} days`:"—";
      renderFilterTable(groups);renderCompare();renderMap(filteredRows(true));
      document.querySelector("#explore-filter-chart").innerHTML=groups.length?bars(groups,item=>item.median,money.format,null,item=>item.city===dashboardState().city):`<p class="empty-state">No median prices to chart for this filter selection.</p>`;
    }
    function initDashboard(rows){
      dashboardRows=rows;const options=setDashboardOptions(rows);restoreDashboard(options);
      const events={"#filter-campus":"change","#filter-city":"change","#filter-year":"change","#filter-beds":"change","#filter-garage":"change","#filter-basement":"change","#filter-fireplace":"change","#filter-price-min":"input","#filter-price-max":"input","#compare-city-a":"change","#compare-city-b":"change"};
      Object.entries(events).forEach(([selector,event])=>document.querySelector(selector).addEventListener(event,renderDashboard));
      ["#living-min-number","#living-min-slider","#living-max-number","#living-max-slider"].forEach(selector=>document.querySelector(selector).addEventListener("input",()=>{const isMin=selector.includes("min"),numMin=document.querySelector("#living-min-number"),numMax=document.querySelector("#living-max-number"),sliderMin=document.querySelector("#living-min-slider"),sliderMax=document.querySelector("#living-max-slider");let value=Number(document.querySelector(selector).value);if(isMin)value=Math.min(value,Number(numMax.value));else value=Math.max(value,Number(numMin.value));(isMin?[numMin,sliderMin]:[numMax,sliderMax]).forEach(el=>el.value=value);renderDashboard();}));
      document.querySelectorAll(".sort-button").forEach(button=>button.addEventListener("click",()=>{const key=button.dataset.sort;dashboardSort={key,direction:dashboardSort.key===key&&dashboardSort.direction==="asc"?"desc":"asc"};renderDashboard();}));
      document.querySelector("#reset-filters").addEventListener("click",()=>{history.replaceState(null,"",location.pathname);location.reload();});
      document.querySelector("#copy-filter-link").addEventListener("click",async()=>{const status=document.querySelector("#share-status");try{await navigator.clipboard.writeText(location.href);status.textContent="Share link copied.";}catch(_){status.textContent="Copy the current page address to share these filters.";}});
      renderDashboard();
    }

    function median(values) {
      const sorted = [...values].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    }

    function showNoResults(chartId, tableId, message) {
      document.querySelector(`#${chartId}`).innerHTML = `<p class="empty-state">${safe(message)}</p>`;
      if (tableId) document.querySelector(`#${tableId}`).innerHTML = `<tr><td colspan="3" class="status">${safe(message)}</td></tr>`;
    }

    function withValidPrice(row) { return row.price >= 10000 && row.price <= 5000000; }
    function updateQ7(rows) {
      const beds = Number(document.querySelector("#q7-beds").value);
      const groups = new Map();
      rows.forEach(row => {
        if (row.beds !== beds || !withValidPrice(row)) return;
        const key = `${row.city}, ${row.state}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row.price);
      });
      const result = [...groups].map(([label, prices]) => ({label, sales: prices.length, median: median(prices)})).sort((a,b) => a.median-b.median || a.label.localeCompare(b.label));
      if (!result.length) {
        setAnswer("q7-answer", `No sales match exactly <strong>${beds} bedrooms</strong> within the valid price range.`);
        showNoResults("q7-chart", "q7-table", "No cities have matching sales for this bedroom count.");
        return;
      }
      const lowest = result[0];
      const tied = result.filter(item => item.median === lowest.median);
      setAnswer("q7-answer", `${tied.map(item => `<strong>${safe(item.label)}</strong>`).join(" and ")} ${tied.length > 1 ? "tie for" : "has"} the lowest median sale price for homes with exactly <strong>${beds} bedrooms</strong>: <strong>${money.format(lowest.median)}</strong>. ${tied.length > 1 ? "All tied cities and every city median are shown below." : `This median is based on ${whole.format(lowest.sales)} sales.`}`);
      document.querySelector("#q7-chart").innerHTML = bars(result, item => item.median, money.format, null, item => tied.includes(item));
      document.querySelector("#q7-table").innerHTML = tableRows(result, item => [safe(item.label), whole.format(item.sales), money.format(item.median)]);
    }

    function inputAmount(id, fallback) {
      const field = document.querySelector(id);
      if (!field.value.trim()) return fallback;
      const parsed = Number(field.value);
      return Number.isFinite(parsed) ? parsed : fallback;
    }
    function updateQ8(rows) {
      const min = inputAmount("#q8-min", 10000), max = inputAmount("#q8-max", 5000000);
      const groups = new Map();
      rows.forEach(row => {
        if (min > max || !withValidPrice(row) || row.price < min || row.price > max || !row.listDate || !row.contractDate) return;
        const key = `${row.city}, ${row.state}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row.daysOnMarket);
      });
      const result = [...groups].map(([label, days]) => ({label, sales: days.length, median: median(days)})).sort((a,b) => a.median-b.median || a.label.localeCompare(b.label));
      if (!result.length) {
        setAnswer("q8-answer", `No sales with both dates fall in the inclusive price range ${money.format(min)}–${money.format(max)}.`);
        showNoResults("q8-chart", "q8-table", "No city has eligible sales in this price range.");
        return;
      }
      const shortest = result[0];
      const tied = result.filter(item => item.median === shortest.median);
      setAnswer("q8-answer", `${tied.map(item => `<strong>${safe(item.label)}</strong>`).join(" and ")} ${tied.length > 1 ? "tie for" : "has"} the shortest median days on market at <strong>${oneDecimal.format(shortest.median)} days</strong> within ${money.format(min)}–${money.format(max)}. The result uses ${whole.format(shortest.sales)} sales for ${safe(shortest.label)}${tied.length > 1 ? "; counts for every city are shown below" : ""}.`);
      document.querySelector("#q8-chart").innerHTML = bars(result, item => item.median, value => `${oneDecimal.format(value)} days`, Math.max(...result.map(x => x.median)) || 1, item => tied.includes(item));
      document.querySelector("#q8-table").innerHTML = tableRows(result, item => [safe(item.label), whole.format(item.sales), `${oneDecimal.format(item.median)} days`]);
    }

    const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    const monthShort = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    function updateQ9(rows) {
      const city = document.querySelector("#q9-city").value;
      const year = Number(document.querySelector("#q9-year").value);
      const counts = Array(12).fill(0);
      rows.forEach(row => {
        if (row.cityKey !== city || !row.saleDate || row.saleYear !== year) return;
        counts[row.saleMonth - 1] += 1;
      });
      const max = Math.max(...counts);
      if (!max) {
        setAnswer("q9-answer", `No sales with a sale date were recorded in ${safe(city)} during ${year}.`);
      } else {
        const peaks = counts.map((count, i) => count === max ? monthNames[i] : null).filter(Boolean);
        setAnswer("q9-answer", `${peaks.map(safe).join(" and ")} ${peaks.length > 1 ? "had the most recorded sales" : "had the most recorded sales"} in ${safe(city)} during ${year}, with <strong>${whole.format(max)} sales</strong>. All monthly counts are shown below.`);
      }
      document.querySelector("#q9-chart").innerHTML = `<div class="month-chart" role="img" aria-label="Monthly sale counts in ${safe(city)}, ${year}">${counts.map((count,i) => `<div class="month-column ${count === max && max > 0 ? "peak" : ""}" title="${monthNames[i]}: ${whole.format(count)} sales"><span class="month-count">${whole.format(count)}</span><span class="month-bar" style="height:${max ? Math.max(2,count/max*150) : 2}px"></span><span class="month-label">${monthShort[i]}</span></div>`).join("")}</div>`;
      document.querySelector("#q9-table").innerHTML = counts.map((count,i) => `<tr><td>${monthNames[i]}</td><td class="num">${whole.format(count)}</td></tr>`).join("");
    }

    function updateQ10(rows) {
      const campus = document.querySelector("#q10-campus").value;
      const budget = inputAmount("#q10-budget", 400000);
      const minBeds = Number(document.querySelector("#q10-beds").value);
      const matched = rows.filter(row => row.university === campus && withValidPrice(row) && row.price <= budget && row.beds >= minBeds);
      if (!matched.length) {
        setAnswer("q10-answer", `No sales match <strong>${safe(campus)}</strong>, a maximum budget of <strong>${money.format(budget)}</strong>, and at least <strong>${minBeds} bedrooms</strong>.`);
        document.querySelector("#q10-chart").innerHTML = `<p class="empty-state">No sales meet all three selected conditions.</p>`;
        return;
      }
      const distance = median(matched.map(row => row.miles));
      setAnswer("q10-answer", `For <strong>${safe(campus)}</strong>, a maximum budget of <strong>${money.format(budget)}</strong>, and at least <strong>${minBeds} bedrooms</strong>, the median distance is <strong>${oneDecimal.format(distance)} miles</strong> across <strong>${whole.format(matched.length)} sales</strong>.`);
      const maxDistance = Math.max(...matched.map(row => row.miles));
      const bins = Array.from({length: 10}, (_,i) => ({from:i*maxDistance/10,to:(i+1)*maxDistance/10,count:0}));
      matched.forEach(row => bins[Math.min(9, Math.floor(row.miles/maxDistance*10))].count += 1);
      const maxCount = Math.max(...bins.map(bin => bin.count));
      const chart = `<div class="distance-stat"><strong>${oneDecimal.format(distance)} mi</strong><span>Median straight-line distance to campus<br>${whole.format(matched.length)} qualifying sales · maximum observed ${oneDecimal.format(maxDistance)} miles</span></div><p class="chart-title">Distribution of qualifying sale distances</p><p class="chart-subtitle">Straight-line miles · bars count sales within each interval</p><div class="bar-list">${bins.map(bin => `<div class="bar-row"><span class="bar-label">${oneDecimal.format(bin.from)}–${oneDecimal.format(bin.to)} mi</span><span class="bar-track"><span class="bar" style="display:block;width:${maxCount ? Math.max(1,bin.count/maxCount*100) : 0}%"></span></span><span class="bar-value">${whole.format(bin.count)} sales</span></div>`).join("")}</div>`;
      document.querySelector("#q10-chart").innerHTML = chart;
    }

    fetch("data/round1_summary.json")
      .then(response => { if (!response.ok) throw new Error("summary unavailable"); return response.json(); })
      .then(data => {
        const sample = document.querySelector("#sample-size");
        if (sample) sample.textContent = whole.format(data.meta.sourceRows);
        const cityCount = document.querySelector("#city-count");
        if (cityCount) cityCount.textContent = data.q1.length;
        const campusCount = document.querySelector("#campus-count");
        if (campusCount) campusCount.textContent = data.q4.length;
        if (document.querySelector("#q1-answer")) { renderQ1(data); renderQ2(data); renderQ3(data); }
        if (document.querySelector("#q4-answer")) { renderQ4(data); renderQ5(data); renderQ6(data); }
        if (document.querySelector("#insight-data")) renderInsights(data);
      })
      .catch(() => document.querySelectorAll(".loading").forEach(node => { node.className = "error"; node.textContent = "The report data could not be loaded. Please refresh or try again later."; }));

    if (document.querySelector("#q7-beds")) fetch("data/college_town_home_sales.csv")
      .then(response => { if (!response.ok) throw new Error("CSV unavailable"); return response.text(); })
      .then(text => {
        const lines = text.trimEnd().split(/\r?\n/);
        const headers = lines.shift().split(",");
        const index = Object.fromEntries(headers.map((header,i) => [header,i]));
        const rows = lines.map(line => {
          // CSV fields containing commas or quotes are not needed for these filters; parse full RFC-style rows safely.
          const fields = [];
          let field = "", quoted = false;
          for (let i=0;i<line.length;i++) {
            const ch=line[i];
            if (quoted) { if(ch==='"' && line[i+1]==='"'){field+='"';i++;} else if(ch==='"') quoted=false; else field+=ch; }
            else if(ch==='"') quoted=true;
            else if(ch===','){fields.push(field);field="";}
            else field+=ch;
          }
          fields.push(field);
          const date=fields[index.sale_date] || "";
          const listDate=fields[index.list_date] || "", contractDate=fields[index.contract_date] || "";
          const flag=column=>fields[index[column]]===""?null:Number(fields[index[column]]);
          return {
            city: fields[index.city], state: fields[index.state], cityKey: `${fields[index.city]}, ${fields[index.state]}`,
            university: fields[index.university], price: Number(fields[index.sale_price]), beds: Number(fields[index.beds]),
            livingArea: fields[index.living_area_sqft]===""?null:Number(fields[index.living_area_sqft]),
            garage:flag("has_garage"),basement:flag("has_basement"),fireplace:flag("has_fireplace"),
            latitude:Number(fields[index.latitude]),longitude:Number(fields[index.longitude]),
            listDate, contractDate, daysOnMarket: listDate && contractDate ? (Date.parse(`${contractDate}T00:00:00Z`)-Date.parse(`${listDate}T00:00:00Z`))/86400000 : null,
            saleDate: date, saleYear: date ? Number(date.slice(0,4)) : null, saleMonth: date ? Number(date.slice(5,7)) : null,
            miles: Number(fields[index.miles_to_campus]),
          };
        });
        const cities = [...new Set(rows.map(row => row.cityKey))].sort((a,b) => a.localeCompare(b));
        const campuses = [...new Set(rows.map(row => row.university))].sort((a,b) => a.localeCompare(b));
        const bedroomValues = [...new Set(rows.map(row => row.beds).filter(Number.isFinite))].sort((a,b)=>a-b);
        const years = [...new Set(rows.map(row => row.saleYear).filter(Number.isFinite))].sort((a,b)=>a-b);
        const fill = (selector, values, format=value=>value) => { document.querySelector(selector).innerHTML=values.map((value,i)=>`<option value="${safe(value)}" ${i===0?"selected":""}>${safe(format(value))}</option>`).join(""); };
        fill("#q7-beds", bedroomValues, value=>`${value} ${value===1?"bedroom":"bedrooms"}`);
        if (bedroomValues.includes(3)) document.querySelector("#q7-beds").value = "3";
        fill("#q9-city", cities);
        fill("#q9-year", years);
        fill("#q10-campus", campuses);
        fill("#q10-beds", bedroomValues, value=>`${value} ${value===1?"bedroom":"bedrooms"} minimum`);
        const listeners = [["#q7-beds",updateQ7],["#q8-min",updateQ8],["#q8-max",updateQ8],["#q9-city",updateQ9],["#q9-year",updateQ9],["#q10-campus",updateQ10],["#q10-budget",updateQ10],["#q10-beds",updateQ10]];
        listeners.forEach(([selector,handler])=>{
          const field=document.querySelector(selector);
          field.addEventListener("input",()=>handler(rows));
          if(selector==="#q8-min"||selector==="#q8-max") field.addEventListener("wheel",event=>event.preventDefault(),{passive:false});
        });
        updateQ7(rows); updateQ8(rows); updateQ9(rows); updateQ10(rows);
        if(document.querySelector("#explore-dashboard")) initDashboard(rows);
      })
      .catch(() => ["q7-answer","q8-answer","q9-answer","q10-answer"].forEach(id=>setAnswer(id,"The sale data could not be loaded. Please refresh or try again later.")));
