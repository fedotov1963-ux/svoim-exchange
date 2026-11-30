/* Скрипты сайта обмена опытом.
   Демо-режим: данные форм и обсуждений хранятся локально в браузере (localStorage). */

(function () {
  'use strict';

  /* ---------- 1. Форма заявки на главной ---------- */

  var form = document.getElementById('request-form');
  if (form) {
    var errorBox = document.getElementById('form-error');
    var successBox = document.getElementById('form-success');
    var rankSelect = document.getElementById('f-rank');

    // Список церковных санов
    var ranks = [
      'Мирянин / мирянка',
      'Алтарник',
      'Иподиакон',
      'Диакон',
      'Иерей (священник)',
      'Протоиерей',
      'Архимандрит',
      'Игумен / игумения',
      'Монах / монахиня',
      'Епископ'
    ];
    if (rankSelect) {
      ranks.forEach(function (r) {
        var opt = document.createElement('option');
        opt.value = r;
        opt.textContent = r;
        rankSelect.appendChild(opt);
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errorBox.classList.remove('show');

      var data = {
        rank: rankSelect.value,
        name: document.getElementById('f-name').value.trim(),
        parish: document.getElementById('f-parish').value.trim(),
        email: document.getElementById('f-email').value.trim(),
        phone: document.getElementById('f-phone').value.trim(),
        date: new Date().toLocaleString('ru-RU')
      };

      var problems = [];
      if (!data.rank) problems.push('укажите церковный сан');
      if (data.name.length < 2) problems.push('укажите имя');
      if (data.parish.length < 3) problems.push('укажите приход');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) problems.push('укажите корректный e-mail');
      var phoneDigits = data.phone.replace(/\D/g, '');
      if (!/^[+\d][\d\s()\-]*$/.test(data.phone) || phoneDigits.length < 10) problems.push('укажите корректный номер телефона');

      if (problems.length) {
        errorBox.textContent = 'Пожалуйста, ' + problems.join(', ') + '.';
        errorBox.classList.add('show');
        return;
      }

      // Сохраняем заявку (в демо - в localStorage; в боевой версии - отправка оператору)
      var requests = [];
      try { requests = JSON.parse(localStorage.getItem('svoim_requests') || '[]'); } catch (err) { requests = []; }
      requests.push(data);
      try { localStorage.setItem('svoim_requests', JSON.stringify(requests)); } catch (err) {}

      form.style.display = 'none';
      successBox.classList.add('show');
    });
  }

  /* ---------- 2. Поиск направлений в дашборде ---------- */

  var searchInput = document.getElementById('dir-search');
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      var q = searchInput.value.toLowerCase().trim();
      document.querySelectorAll('.dir-card').forEach(function (card) {
        var text = card.textContent.toLowerCase();
        card.style.display = (!q || text.indexOf(q) !== -1) ? '' : 'none';
      });
    });
  }

  /* ---------- 3. Панели сайдбара (профиль / уведомления / поддержка) ---------- */

  // Заполняем профиль из последней заявки (демо)
  var profileTable = document.getElementById('profile-table');
  if (profileTable) {
    var reqs = [];
    try { reqs = JSON.parse(localStorage.getItem('svoim_requests') || '[]'); } catch (err) { reqs = []; }
    var last = reqs.length ? reqs[reqs.length - 1] : null;
    var cells = profileTable.querySelectorAll('td[data-field]');
    cells.forEach(function (td) {
      var f = td.getAttribute('data-field');
      td.textContent = (last && last[f]) ? last[f] : '—';
    });
  }

  // Переключение панелей по якорям сайдбара
  var panels = document.querySelectorAll('.dash-panel');
  if (panels.length) {
    var links = document.querySelectorAll('.sidebar-menu a[data-panel]');
    // Заголовки панелей
    var titles = {
      directions: ['Список направлений', 'Доступные направления'],
      profile: ['Профиль', 'Данные вашей заявки'],
      notifications: ['Уведомления', 'События на площадке'],
      support: ['Служба поддержки', 'Контакты для вопросов по работе площадки']
    };
    var dashTitle = document.getElementById('dash-title');
    var dashSub = document.getElementById('dash-sub');

    function showPanel(id) {
      panels.forEach(function (p) {
        p.style.display = (p.id === 'panel-' + id) ? '' : 'none';
      });
      links.forEach(function (a) {
        a.classList.toggle('active', a.getAttribute('data-panel') === id);
      });
      if (titles[id]) {
        if (dashTitle) dashTitle.textContent = titles[id][0];
        if (dashSub) dashSub.textContent = titles[id][1];
      }
    }
    links.forEach(function (a) {
      a.addEventListener('click', function (e) {
        // Все пункты меню переключают панель без перезагрузки страницы;
        // у ссылок есть реальный href для случая без JavaScript
        e.preventDefault();
        showPanel(a.getAttribute('data-panel'));
        try { history.replaceState(null, '', a.getAttribute('href')); } catch (err) {}
        var head = document.querySelector('.dash-main');
        if (head) head.scrollIntoView({ block: 'start' });
      });
    });
    // Панель при загрузке: по якорю в адресе (#profile, #notifications, #support),
    // иначе по умолчанию — список направлений
    var hash = location.hash.replace('#', '');
    var start = (hash && document.getElementById('panel-' + hash)) ? hash : 'directions';
    showPanel(start);

    // Пункт «Поиск»: показывает список направлений и ставит фокус в строку поиска
    var menuSearch = document.getElementById('menu-search');
    if (menuSearch) {
      menuSearch.addEventListener('click', function (e) {
        e.preventDefault();
        showPanel('directions');
        var inp = document.getElementById('dir-search');
        if (inp) { inp.focus(); inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      });
    }
  }

  /* ---------- 4. Обсуждение на страницах направлений ---------- */

  var qaForm = document.getElementById('qa-form');
  if (qaForm) {
    var key = qaForm.getAttribute('data-key');
    var list = document.getElementById('qa-list');
    var emptyMsg = document.getElementById('qa-empty');

    function loadQA() {
      var items = [];
      try { items = JSON.parse(localStorage.getItem(key) || '[]'); } catch (err) { items = []; }
      list.querySelectorAll('.qa-item').forEach(function (n) { n.remove(); });
      emptyMsg.style.display = items.length ? 'none' : '';
      items.forEach(function (it) {
        var div = document.createElement('div');
        div.className = 'qa-item';
        div.innerHTML =
          '<div class="q-head"><span class="q-author"></span><time></time></div>' +
          '<div class="q-text"></div>';
        div.querySelector('.q-author').textContent = it.author;
        div.querySelector('time').textContent = it.date;
        div.querySelector('.q-text').textContent = it.text;
        list.appendChild(div);
      });
    }

    qaForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var author = document.getElementById('qa-name').value.trim();
      var text = document.getElementById('qa-text').value.trim();
      if (author.length < 2 || text.length < 5) return;
      var items = [];
      try { items = JSON.parse(localStorage.getItem(key) || '[]'); } catch (err) { items = []; }
      items.push({
        author: author,
        text: text,
        date: new Date().toLocaleString('ru-RU')
      });
      try { localStorage.setItem(key, JSON.stringify(items)); } catch (err) {}
      qaForm.reset();
      loadQA();
    });

    loadQA();
  }

  /* ---------- 4.5 Лайтбокс: увеличение фото по клику ---------- */

  var zoomImgs = document.querySelectorAll('.photo-card img, .about-photo img');
  if (zoomImgs.length) {
    var lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.innerHTML = '<button class="lb-close" aria-label="Закрыть">×</button><img src="" alt=""><div class="lb-cap"></div>';
    document.body.appendChild(lb);
    var lbImg = lb.querySelector('img');
    var lbCap = lb.querySelector('.lb-cap');

    function openLB(src, cap) {
      lbImg.src = src;
      lbImg.alt = cap || '';
      lbCap.textContent = cap || '';
      lb.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
    function closeLB() {
      lb.classList.remove('open');
      lbImg.src = '';
      document.body.style.overflow = '';
    }

    zoomImgs.forEach(function (img) {
      img.classList.add('zoomable');
      img.addEventListener('click', function () {
        // подпись: текст карточки под фото
        var card = img.closest('.photo-card');
        var cap = '';
        if (card) {
          var capEl = card.querySelector('.cap');
          if (capEl) {
            var b = capEl.querySelector('b');
            var bText = b ? b.textContent.trim() : '';
            var rest = capEl.textContent.replace(bText, '').trim();
            cap = (bText + (rest ? ' — ' + rest : '')).trim();
          }
        }
        openLB(img.currentSrc || img.src, cap);
      });
    });
    lb.addEventListener('click', function (e) {
      if (e.target === lb || e.target.classList.contains('lb-close')) closeLB();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && lb.classList.contains('open')) closeLB();
    });
  }

  /* ---------- 5. Год в подвале ---------- */

  document.querySelectorAll('.year-now').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
