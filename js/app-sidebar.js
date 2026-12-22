(()=> {
  if (document.querySelector(".app-sidebar")) return;
  const admin = location.pathname.includes("/admin/");
  const root = admin ? "../" : "./";
  const groups = [
    { label: "ПЛАТФОРМА", links: [["⌂","Главная",root+"index.html#/"],["▤","Обучение",root+"index.html#/course"],["◈","Практика",root+"hub.html#practice"],["▧","База знаний",root+"hub.html#knowledge"]] },
    { label: "ИНСТРУМЕНТЫ", links: [["⌘","Полезные инструменты",root+"hub.html#tools"],["?","Центр помощи",root+"hub.html#help"],["↗","Сообщить об ошибке",root+"bug-report.html"]] }
  ];
  if (!admin) groups.push({label:"КУРС",links:[["✓","Результаты",root+"index.html#/results"],["i","О проекте",root+"index.html#/project"],["?","Вопросы и ответы",root+"index.html#/faq"]]});
  if (admin) groups.push({ label:"УПРАВЛЕНИЕ", links:[["▦","Обзор админки","dashboard.html"],["Aa","Шрифты и оформление","fonts.html"],["✎","Материалы","content.html"],["◎","Тренажёры","simulators.html"]] });
  const nav = document.createElement("aside");
  nav.className = "app-sidebar";
  nav.setAttribute("aria-label","Основная навигация");
  nav.innerHTML =
    '<div class="app-sidebar__brand-row"><a class="app-sidebar__brand" href="'+root+'index.html#/"><span class="app-sidebar__mark">K</span><span>КИБЕРГИГИЕНА</span></a><button class="app-sidebar__mobile-close" type="button" aria-label="Закрыть меню">×</button></div>' +
    groups.map(group => '<section class="app-sidebar__group"><div class="app-sidebar__label">'+group.label+'</div>'+group.links.map(([icon,label,url])=>'<a class="app-sidebar__link" aria-label="'+label+'" title="'+label+'" href="'+url+'"><span class="app-sidebar__icon">'+icon+'</span><span>'+label+'</span></a>').join("")+'</section>').join("") +
    '<div class="app-sidebar__bottom"><button class="app-sidebar__collapse" type="button" aria-label="Свернуть меню" title="Свернуть меню">‹</button></div>';
  // Reuse the original header menu button instead of creating a duplicate.
  const trigger = document.querySelector(".menu-toggle") || document.createElement("button");
  trigger.className = "app-sidebar-mobile-trigger";
  trigger.type = "button";
  trigger.removeAttribute("data-action");
  nav.id = "platform-menu";
  trigger.setAttribute("aria-controls",nav.id);
  trigger.setAttribute("aria-label","Открыть меню");
  trigger.setAttribute("aria-expanded","false");
  trigger.textContent = "☰";
  const backdrop = document.createElement("button");
  backdrop.className = "app-sidebar-backdrop";
  backdrop.type = "button";
  backdrop.setAttribute("aria-label","Закрыть меню");
  const mobile = matchMedia("(max-width:820px)");
  const closeButton = nav.querySelector(".app-sidebar__mobile-close");
  backdrop.tabIndex = -1;
  const close = () => {
    const restore = document.body.classList.contains("app-sidebar-open");
    nav.inert = mobile.matches;
    document.body.classList.remove("app-sidebar-open");
    trigger.textContent = "☰";
    trigger.setAttribute("aria-label","Открыть меню");
    trigger.setAttribute("aria-expanded","false");
    if (restore && mobile.matches) trigger.focus();
  };
  const open = () => {
    nav.inert = false;
    document.body.classList.add("app-sidebar-open");
    trigger.textContent = "×";
    trigger.setAttribute("aria-label","Закрыть меню");
    trigger.setAttribute("aria-expanded","true");
    closeButton.focus();
  };
  trigger.addEventListener("click",()=>document.body.classList.contains("app-sidebar-open") ? close() : open());
  backdrop.addEventListener("click",close);
  nav.querySelector(".app-sidebar__mobile-close").addEventListener("click",close);
  nav.querySelectorAll("a").forEach(link=>link.addEventListener("click",close));
  const collapseButton=nav.querySelector(".app-sidebar__collapse");
  document.addEventListener("keydown",event=>{
    if (!document.body.classList.contains("app-sidebar-open")) return;
    if (event.key === "Escape") close();
    if (event.key !== "Tab") return;
    const links = nav.querySelectorAll("a");
    const first = links[0], last = links[links.length-1];
    if (event.shiftKey && document.activeElement === first) {event.preventDefault(); last.focus();}
    if (!event.shiftKey && document.activeElement === last) {event.preventDefault(); first.focus();}
  });
  const syncCollapseButton=()=>{
    const collapsed=document.body.classList.contains("app-sidebar-collapsed");
    collapseButton.textContent=collapsed?"›":"‹";
    collapseButton.setAttribute("aria-label",collapsed?"Развернуть меню":"Свернуть меню");
    collapseButton.title=collapsed?"Развернуть меню":"Свернуть меню";
  };
  collapseButton.addEventListener("click",()=>{
    const collapsed=document.body.classList.toggle("app-sidebar-collapsed");
    try { localStorage.setItem("cyber-sidebar-collapsed",collapsed ? "1" : "0"); } catch {}
    syncCollapseButton();
  });
  document.body.classList.add("has-app-sidebar");
  document.body.prepend(nav,trigger,backdrop);
  function layout(){
    close();
    let collapsed = false;
    try { collapsed = localStorage.getItem("cyber-sidebar-collapsed")==="1"; } catch {}
    document.body.classList.toggle("app-sidebar-collapsed",!mobile.matches && collapsed);
    syncCollapseButton();
  }
  function highlight(){
    const key = url => {
      const file = url.pathname.split("/").pop();
      const route = url.hash.split("?")[0];
      if (file === "hub.html") return route || "#practice";
      if (file && !["index.html","classic.html"].includes(file)) return file;
      return ["#/module","#/quiz","#/review"].includes(route) ? "#/course" : route || "#/";
    };
    for (const link of nav.querySelectorAll(".app-sidebar__link")) {
      if (key(link) === key(location)) link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    }
  }
  mobile.addEventListener("change",layout);
  window.addEventListener("hashchange",highlight);
  layout();
  highlight();
})();
