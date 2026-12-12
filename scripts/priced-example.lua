-- One fictional takeoff generates both the printed bill and its interactive marks.
-- Dimensions are in mm. Each opening has one head, one window and one sill.
local width, height, storeys = 2000, 1800, 3
local faces = {
  {en="South", pl="Południe", bays=5, x=64,  y=128,    slope=0.25},
  {en="East",  pl="Wschód",  bays=3, x=459, y=226.75, slope=-0.45}
}
local lines = {
  {en="Head flashings", pl="Obróbki nad oknami", unit="m", material=24, labour=16,
   measure=width/1000,
   scope="Folded aluminium across the head of each opening. No allowance for side returns.",
   zakres="Gięta blacha aluminiowa na szerokości otworu. Pomijamy zagięcia boczne."},
  {en="Window units", pl="Okna z ramami", unit="m²", material=180, labour=45,
   measure=width*height/1000000,
   scope="Frame and glass by opening area. Flashings and sills have separate bill items.",
   zakres="Ramy i przeszklenia według powierzchni otworów. Obróbki i parapety wyceniamy osobno."},
  {en="Aluminium sills", pl="Parapety aluminiowe", unit="nr", material=50, labour=20,
   measure=1,
   scope="One complete aluminium sill per opening, including both end caps.",
   zakres="Jeden parapet z dwoma zakończeniami na każdy otwór okienny."}
}
local fmt = string.format

-- Coordinates for a folded pair of elevations. Each face has its own openings.
local function building(marks, label)
  local svg = {[[
<svg class="ps-building" viewBox="0 0 760 530" role="group" aria-label="]] .. label .. [[">
<defs>
  <linearGradient id="ps-south" x2="0.9" y2="1">
    <stop stop-color="#eadccb"/><stop offset=".54" stop-color="#c5b8a9"/><stop offset="1" stop-color="#988c80"/>
  </linearGradient>
  <linearGradient id="ps-east" x2=".4" y2="1">
    <stop stop-color="#877f75"/><stop offset="1" stop-color="#514e4a"/>
  </linearGradient>
  <linearGradient id="ps-roof" x2=".7" y2="1">
    <stop stop-color="#747570"/><stop offset="1" stop-color="#b4b1a9"/>
  </linearGradient>
  <linearGradient id="ps-glass" x2=".4" y2="1">
    <stop stop-color="#1b282e"/><stop offset=".58" stop-color="#506068"/><stop offset="1" stop-color="#26343a"/>
  </linearGradient>
  <linearGradient id="ps-lit" x2=".25" y2="1">
    <stop stop-color="#433933"/><stop offset=".5" stop-color="#917356"/><stop offset="1" stop-color="#e6c598"/>
  </linearGradient>
  <pattern id="ps-slats" width="4" height="8" patternUnits="userSpaceOnUse">
    <path d="M1 0v8" stroke="#111b20" opacity=".27"/><path d="M2 0v8" stroke="#fff" opacity=".23"/>
  </pattern>
  <pattern id="ps-roof-lines" width="11" height="9" patternUnits="userSpaceOnUse" patternTransform="skewY(14)">
    <path d="M0 0h11" stroke="#30312f" opacity=".22" stroke-width="1.1"/>
  </pattern>
  <g id="ps-bay">
    <path d="M0 0v84M79 0v84" stroke="#1b2225" stroke-width=".8" opacity=".45"/>
    <path fill="url(#ps-slats)" d="M1 1h10v82H1zM68 1h10v82H68z"/>
    <path d="M11 1v82M68 1v82" stroke="#e6dcca" stroke-width="1.3" opacity=".65"/>
    <path fill="#232726" d="M13.5 17h52v49h-52z"/>
    <path d="M14 64l4-4h42l5 4z" fill="#c5beb4"/>
    <path d="M65 19l-4 4v37l4 4z" fill="#84796c"/>
    <path d="M12 67l5 5h49v-5z" fill="#1e2627" opacity=".4"/>
    <path d="M0 80h79" stroke="#272723" stroke-width="2"/><path d="M0 82h79" stroke="#fff" opacity=".32"/>
  </g>
  <g id="ps-frame">
    <path d="M16 23h44v38H16zM31 23v38M33 23v38M16 52h15" stroke="#192224" stroke-width="1.5" fill="none"/>
    <path d="M17 24h42M34 24v36" stroke="#fdf9e6" opacity=".55" fill="none"/>
    <path fill="#e1ebee" opacity=".10" d="M17 24h42L17 44z"/>
    <path d="M16 55h44" stroke="#fff" opacity=".17" stroke-width=".65"/>
  </g>
</defs>
<path d="M15 389l444 118 278-123-452-97z" fill="#0c0f10" opacity=".36"/>
<path d="M64 128L301 21.35l395 98.75-237 106.65z" fill="url(#ps-roof)" stroke="#d9d5ca" stroke-width="2"/>
<path d="M83 126l218-97 377 93-219 98z" fill="url(#ps-roof-lines)" stroke="#515552" stroke-width="2"/>
<path d="M83 126l218-97 377 93-377-84z" fill="#393c3b" opacity=".66"/>
<path d="M105 128l197-88 347 84-191 88z" stroke="#d4d0c6" stroke-width=".85" fill="none"/>
<g fill="none" stroke="#b2bab7" stroke-width=".8" opacity=".66">
 <path d="M26 380l429 108 276-122M47 125l-9-2m4 0v269m-4-1 9 2M29 211h22m-22 84h22M29 379h22"/>
 <path d="M64 391v32m395 67v29m237-136v30M54 410l405 101 249-111" stroke-dasharray="3 4"/>
</g>]]}
  local function add(s) svg[#svg+1] = s end
  for f,face in ipairs(faces) do
    local span = face.bays*79
    add(fmt([[<g class="ps-face" transform="matrix(1 %s 0 1 %s %s)" role="group" aria-label="%s">
      <rect width="%d" height="264" fill="url(#ps-%s)"/>
      <path d="M0 5h%dM0 259h%d" stroke="#222827" stroke-width="8"/>
      <path d="M0 1h%d" stroke="#ebe4d9" stroke-width="2"/>]],
      face.slope,face.x,face.y,face.name,span,face.en:lower(),span,span,span))
    for _,opening in ipairs(face.openings) do
      local x, y = (opening.bay-1)*79, (opening.floor-1)*84+6
      local lit = (opening.bay*7+opening.floor*3+f)%5 == 0
      add(fmt([[<g transform="translate(%d %d)">
        <use href="#ps-bay"/>
        <path d="M16 23h44v38H16z" fill="url(#ps-%s)"/>
        <use href="#ps-frame"/>]],x,y,lit and "lit" or "glass"))
      local function mark(i,shape)
        add(fmt([[<g %s>%s</g>]], marks(i,f,opening),shape))
      end
      mark(1,[[<path class="ps-ink" d="M13 17h53v2H13z"/><path class="ps-hit" d="M9 5h61v23H9z"/>]])
      mark(2,[[<path class="ps-ink ps-pane" d="M14 20h51v44H14z"/><path class="ps-hit" d="M9 28h61v28H9z"/>]])
      mark(3,[[<path class="ps-ink" d="M13 64h53l-3 3H10z"/><path class="ps-hit" d="M9 56h61v23H9z"/>]])
      add("</g>")
    end
    add("</g>")
  end
  add([[<path d="M459 227v264" stroke="#ece0cb" stroke-width="1.6" opacity=".76"/></svg>]])
  return table.concat(svg)
end

-- Exploded reference detail. It explains the rows but has no measured marks.
local function detail(control, label, full)
  local function part(n, y, geometry)
    local caption = full and fmt([[
      <text x="475" y="%d" fill="currentColor">0%d</text>
      <text x="475" y="%d" fill="currentColor" class="ps-part-name">%s</text>
      <rect x="453" y="%d" width="300" height="90" class="ps-hit"/>]],
      y-9,n,y+22,lines[n].name,y-45) or ""
    return fmt([[<g %s>%s
       <path class="ps-leader" d="M354 %d h105"/>
       <circle cx="354" cy="%d" r="4" fill="currentColor"/>%s
    </g>]],control(n), geometry, y,y,caption)
  end
  return [[<svg class="ps-detail" viewBox="0 0 760 580" role="group" aria-label="]] .. label .. [[">
    <defs>
      <linearGradient id="ps-section" x2=".95" y2="1">
        <stop class="ps-sky" stop-color="#1b272d"/><stop class="ps-horizon" offset=".58" stop-color="#62747b"/><stop class="ps-ground" offset="1" stop-color="#364349"/>
      </linearGradient>
    </defs>
    <path fill="none" d="M94 41v382M363 94v396M151 20v369M418 74v385" stroke="#b3b6b5" opacity=".7" stroke-width="1" stroke-dasharray="4 6"/>
    <g transform="matrix(1 .2 0 1 98 119)" fill="none" stroke="#adb0aa" stroke-width="1.2">
       <path d="M-19 0h-26m13-10v260m-12-10h25M-37 5l10-10m-10 250 10-10"/>
       <path d="M0 360v46m266-46v46M-8 390h282M-5 395l10-10m256 10 10-10"/>
       <g class="ps-dims">
         <text x="133" y="396">]]..width..[[ mm</text>
         <text transform="translate(-32 120) rotate(-90)" y="6">]]..height..[[ mm</text>
       </g>
    </g>]] ..
    part(1,119,[[
      <g transform="matrix(1 .2 0 1 90 42)" class="ps-metal">
        <path d="M0 22l54-30v-18l270 0v18l-54 30z"/>
        <path d="M54-26v18h270v-18zM0 22h270v12H0z" class="ps-fold"/>
        <path d="M0 34h270l6-3H6zM270 22l54-30" class="ps-edge"/>
      </g>]]) ..
    part(2,282,[[
      <g transform="matrix(1 .2 0 1 98 119)">
        <path d="M0 0l38-22h266L266 0zM266 0l38-22v240l-38 22z" fill="#797974" stroke="#cbccc6"/>
        <path class="ps-profile" d="M0 0h266v240H0z" fill="#2f3231" stroke="#d4d1c6" stroke-width="2"/>
        <path d="M11 11h75v218H11zM99 11h156v218H99z" fill="url(#ps-section)" stroke="#d4d1c6" stroke-width="2"/>
        <path d="M12 12h72L12 89zm88 0h146L100 163zm155 206-11 11H129L255 97z" fill="#ced4cf" opacity=".13"/>
        <path d="M13 21l63 198M13 219L76 21" stroke="#c1d0d5" stroke-dasharray="3 5" fill="none" opacity=".65"/>
        <path d="M9 176h80m-80 5h80M271-3v239m10-245v240m10-245v242" stroke="#272b2c" fill="none" stroke-width="2"/>
        <g stroke="#d6e1de" stroke-width="1" fill="none" opacity=".8">
          <path d="M5 5h256v230H5zM91 5v230m4-230v230M14 14h69v211H14zM102 14h150v211H102z"/>
          <path d="M255 146l-79 80m76-59-58 59m28-13 30-30" opacity=".62"/>
        </g>
        <path d="M79 104h5v20h-5zM81 111H65v4h16" fill="#b9c3c0" stroke="#435152"/>
        <path class="ps-ink ps-pane" d="M1 1h264v238H1z"/>
      </g>]]) ..
    part(3,480,[[
      <g transform="matrix(1 .2 0 1 79 430)" class="ps-metal">
        <path d="M0 0l66-42h272L272 0z"/>
        <path class="ps-fold" d="M0 0h272v17H0zM66-42v-11h272v11z"/>
        <path class="ps-edge" d="M0 0v-10l66-43v11zM272 0v-10l66-43v11zM0 17l-3 3h272l3-3z"/>
      </g>]]) .. "</svg>"
end

local function render(args)
  local full = pandoc.utils.stringify(args[1]) == "bill"
  local pl = pandoc.utils.stringify(args[2]) == "pl"
  local function tr(en,polish) return pl and polish or en end
  local function decimal(n)
    local s=fmt("%.2f",n)
    return (s:gsub("%.",tr(".",",")))
  end
  local function money(n)
    local s=decimal(n):gsub("^(%d+)(%d%d%d)([.,])", "%1"..tr(","," ").."%2%3")
    return tr("£"..s,s.." GBP")
  end
  local function quantity(i,n)
    return (i==3 and tostring(n) or decimal(n)).." "..lines[i].u
  end
  local function rate(i,n) return money(n).."/"..lines[i].u end
  for i,line in ipairs(lines) do
    line.name=tr(line.en,line.pl)
    line.u=i==3 and tr("nr","szt.") or line.unit
    line.qty=0
    line.rate=line.material+line.labour
  end
  local openings=0
  for _,face in ipairs(faces) do
    face.name=tr(face.en,face.pl)
    face.openings={}
    for floor=1,storeys do
      for bay=1,face.bays do
        openings=openings+1
        local opening={floor=floor,bay=bay,number=#face.openings+1}
        for i,line in ipairs(lines) do
          opening[i]=line.measure
          line.qty=line.qty+opening[i]
        end
        table.insert(face.openings,opening)
      end
    end
  end
  local function mark(i,f,opening)
    local face=faces[f]
    local name=fmt("%s · %s %d · %s · %s",face.name,tr("Opening","Otwór"),opening.number,lines[i].name,quantity(i,opening[i]))
    return fmt('class="ps-mark" data-item="%d" data-label="%s"',i,name)
  end
  local function part(i)
    return fmt('class="ps-part" data-item="%d" data-label="%s"',i,lines[i].name)
  end
  local function spans(i)
    local result={}
    for _,face in ipairs(faces) do
      local subtotal=0
      for _,opening in ipairs(face.openings) do subtotal=subtotal+opening[i] end
      result[#result+1]=fmt('<span>%s <b>%d × %s</b> <strong>%s</strong></span>',face.name,#face.openings,
        quantity(i,lines[i].measure),quantity(i,subtotal))
    end
    return table.concat(result)
  end
  local function breakdown(i)
    local item=lines[i]
    local basis
    if i==1 then basis=decimal(width/1000).." m" end
    if i==2 then basis=decimal(width/1000).." m × "..decimal(height/1000).." m" end
    if i==3 then basis=tr("1 sill","1 parapet") end
    return fmt([[
      <div class="ps-calculation" data-item="%d">
        <h3>0%d &nbsp; %s</h3>
        <p class="ps-basis">%d × %s = %s</p>
        <p class="ps-scope">%s</p>
        <dl>
          <div><dt>%s</dt><dd>%s</dd></div>
          <div><dt>%s</dt><dd>%s</dd></div>
          <div><dt>%s</dt><dd>%s</dd></div>
        </dl>
        <div class="ps-result"><span>%s × %s</span><strong>%s</strong></div>
      </div>]], i,i,item.name,openings,basis,quantity(i,item.qty),tr(item.scope,item.zakres),
      tr("Materials","Materiały"),rate(i,item.material),tr("Labour","Robocizna"),rate(i,item.labour),
      tr("Unit rate","Cena jednostkowa"),rate(i,item.rate),quantity(i,item.qty),rate(i,item.rate),money(item.qty*item.rate))
  end
  local rows,totals,panels={},{},{}
  for i,line in ipairs(lines) do
    rows[i]=fmt([[<button type="button" class="ps-row" data-item="%d" disabled>
      <span>0%d</span><span>%s</span><b>%s</b><strong>%s</strong></button>]],
      i,i,line.name,quantity(i,line.qty),money(line.qty*line.rate))
    totals[i]=fmt('<div class="ps-totals" data-item="%d"><em>%s</em>%s</div>',i,line.name,spans(i))
    panels[i]=breakdown(i)
  end
  local detailName=tr("Window detail","Detal okna")
  local drawing=detail(part,detailName,full)
  local note=tr("The drawings, quantities and prices are fictional. Rates exclude waste, overheads, profit and VAT.",
                "Rysunki, ilości i ceny są fikcyjne. Ceny nie uwzględniają odpadów, kosztów pośrednich, zysku ani VAT.")
  if not full then
    -- The labelled parts are native controls, including when scripting is off.
    local labels={}
    for i,line in ipairs(lines) do
      labels[i]=fmt([[<label class="ps-choice"><input type="radio" name="component" value="%d"%s>
        <span><b>0%d · %s</b>%s</span></label>]],i,i==1 and " checked" or "",i,quantity(i,line.qty),line.name)
    end
    return pandoc.RawBlock("html",fmt([[
      <section class="ps-demo ps-rate" id="rate-example" tabindex="-1" aria-labelledby="ps-title">
        <div class="ps-stage">
          <h2 class="micro slash" id="ps-title">%s</h2>
          <fieldset class="ps-views">
            <legend class="visually-hidden">%s</legend>
            %s%s
          </fieldset>
          <div class="ps-elevations"><span>%s</span><strong>%s</strong></div>
        </div>
        <div class="ps-paper">
          <div class="micro slash">%s</div>
          <div class="ps-lines" role="status" aria-atomic="true">%s</div>
          <p class="ps-note">%s</p>
          <a class="folio-link no-external" href="%s">%s <span aria-hidden="true">↗</span></a>
        </div>
      </section>]],
      tr("Select a part of the window","Wybierz element okna"),tr("Bill item","Pozycja kosztorysu"),
      drawing,table.concat(labels),
      fmt("%s %d &nbsp; + &nbsp; %s %d",faces[1].name,#faces[1].openings,faces[2].name,#faces[2].openings),
      fmt("%d %s",openings,tr("openings","otwory")),
      tr("Sample estimate &nbsp; / &nbsp; GBP","Przykładowa wycena &nbsp; / &nbsp; GBP"),table.concat(panels),note,
      tr('../tender-winning.html#priced-scope','../wygrywanie-przetargow.html#priced-scope'),
      tr("Check the quantities on both elevations","Sprawdź ilości na obu elewacjach")))
  end
  local drawings=fmt([[
    <div class="ps-switch" hidden>
      <button type="button" aria-pressed="true">%s</button>
      <button type="button" aria-pressed="false">%s</button>
    </div>
    <div class="ps-views">
      %s
      %s
    </div>
    <div class="ps-pick" aria-hidden="true" hidden><span></span><b></b></div>
    <div class="ps-tally">
      %s
      <p class="ps-reference" hidden>%s</p>
    </div>]],tr("Elevations","Elewacje"),detailName,building(mark,tr("South and east elevations","Elewacja południowa i wschodnia")),
      drawing,table.concat(totals),tr("Typical detail only. Quantities come from the elevations.","Detal poglądowy. Ilości wynikają z pomiaru na elewacjach."))
  local instructions=tr("Select a mark to check its price. Select a bill item to find it on both elevations.",
                          "Wybierz element, aby sprawdzić cenę. Wybierz pozycję kosztorysu, aby zobaczyć ją na obu elewacjach.")
  local bill=fmt([[
      <p class="ps-help" hidden>%s</p>
      <div class="ps-rows" role="group" aria-label="%s">%s</div>
      <div class="ps-live" role="status" aria-atomic="true"></div>
      %s]],instructions,tr("Bill items","Pozycje kosztorysu"),table.concat(rows),table.concat(panels))
  return pandoc.RawBlock("html",fmt([[
    <section class="ps-demo ps-bill" id="priced-scope" tabindex="-1" aria-labelledby="ps-title">
      <div class="ps-stage">
        <div class="ps-stamp">%s</div>
        %s
      </div>
      <div class="ps-paper">
        <div class="micro slash">%s</div>
        <h2 id="ps-title">%s<span>?</span></h2>
        %s
        <p class="ps-note">%s</p>
        <a class="folio-link no-external" href="%s">%s <span aria-hidden="true">↗</span></a>
      </div>
    </section>]],
      tr("Fictional project","Projekt fikcyjny"),drawings,tr("Sample bill &nbsp; / &nbsp; GBP","Przykładowy kosztorys &nbsp; / &nbsp; GBP"),
      tr("Where is this priced","Gdzie to wyceniono"),bill,note,
      tr('contact.html#sample','kontakt.html#probny'),
      tr("Request a free sample takeoff","Zamów bezpłatny przedmiar próbny")))
end

return {["priced-example"]=render}
