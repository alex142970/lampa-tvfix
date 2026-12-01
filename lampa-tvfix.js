/**
 * Lampa TV-fix v3 — принудительный ТВ-режим + диагностика на экране.
 *
 * Причина бага в Lampa 3.4.9: platform='apple_tv' ставится только если в UA есть
 * "ipad" И вьюпорт ровно 1920x1080 (src/core/platform.js). Иначе платформа пустая,
 * Platform.screen('tv') = false, а класс .focus в Controller.focus() навешивается
 * только внутри if (Platform.screen('tv')) — подсветки нет, DeviceInput.canClick()
 * режет нажатия.
 *
 * v3 дополнительно рисует поверх экрана отчёт: размеры, UA, состояние платформы,
 * количество .selector и .focus. По нему видно, работает ли фикс и что мешает.
 */
(function () {
    if (window.__lampa_tvfix) return

    window.__lampa_tvfix = true

    var shown = false

    function overlay(lines) {
        try {
            var old = document.getElementById('tvfix-box')

            if (old) old.remove()

            var box = document.createElement('div')

            box.id = 'tvfix-box'
            box.style.cssText = [
                'position:fixed', 'left:2vw', 'top:2vh', 'z-index:2147483647',
                'background:rgba(0,0,0,.88)', 'color:#fff', 'padding:1.4vw 1.6vw',
                'border:2px solid #ffcc00', 'border-radius:1vw',
                'font:600 1.35vw/1.45 -apple-system,Helvetica,Arial,sans-serif',
                'white-space:pre-wrap', 'max-width:94vw', 'pointer-events:none'
            ].join(';')

            box.textContent = 'TV-FIX\n' + lines.join('\n')

            document.body.appendChild(box)

            setTimeout(function () {
                if (box.parentNode) box.parentNode.removeChild(box)
            }, 45000)
        }
        catch (e) {}
    }

    function patch(tag) {
        var L = window.Lampa

        if (!L || !L.Platform || !L.Storage) return false

        var P = L.Platform
        var S = L.Storage

        var before = {
            platform: S.get('platform', ''),
            tv: P.tv(),
            screen_tv: P.screen('tv'),
            nav: S.field('navigation_type')
        }

        // 1. Главное: сообщаем платформу. Platform.tv() читает Storage,
        //    поэтому этот ключ согласует tv(), screen('tv') и is('apple_tv').
        S.set('platform', 'apple_tv', true)
        S.set('native', true, true)

        // 2. Навигация пультом, без мобильного режима
        S.set('is_true_mobile', false, true)
        S.set('navigation_type', 'controll', true)

        // 3. Страховка: переопределяем функции напрямую
        P.tv = function () { return true }

        P.screen = function (need) {
            if (need == 'tv') return true
            if (need == 'mobile') return false
            if (need == 'light') return !!S.field('light_version')
            return false
        }

        // 4. Классы body, выставленные при старте
        var body = document.body

        body.classList.remove(
            'platform--noname', 'platform--apple', 'platform--browser',
            'platform--android', 'mouse--controll', 'true--mobile', 'touch-device'
        )
        body.classList.add('platform--apple_tv')

        // 5. HoverSwitcher глушит pointer-events после первого нажатия пульта
        function restorePointer() {
            var styles = document.head.querySelectorAll('style')

            for (var i = 0; i < styles.length; i++) {
                if ((styles[i].textContent || '').trim() === '* { pointer-events: none !important; }') {
                    styles[i].media = 'not all'
                }
            }
        }

        document.addEventListener('keydown', restorePointer, true)
        restorePointer()

        // 6. Заставляем приложение заново применить фокус
        function press(code) {
            var e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true })

            Object.defineProperty(e, 'keyCode', { get: function () { return code } })
            Object.defineProperty(e, 'which', { get: function () { return code } })

            window.dispatchEvent(e)
        }

        setTimeout(function () { press(40) }, 500)
        setTimeout(function () { press(38) }, 900)

        // 7. Отчёт на экран
        setTimeout(function () {
            var ua = navigator.userAgent
            var sel = document.querySelectorAll('.selector')

            if (!shown) {
                shown = true

                overlay([
                    '[' + tag + '] ' + window.innerWidth + 'x' + window.innerHeight +
                        ' @' + (window.devicePixelRatio || 1) + '  nav=' + S.field('navigation_type'),
                    'ua: ' + (ua.length > 96 ? ua.slice(0, 96) + '…' : ua),
                    'ipad=' + (/ipad/i.test(ua)) + '  touch=' + ('ontouchstart' in window) +
                        '  points=' + navigator.maxTouchPoints,
                    'platform: «' + before.platform + '» -> «' + S.get('platform', '') + '»',
                    'is tv: ' + before.tv + ' -> ' + P.tv() +
                        '   screen(tv): ' + before.screen_tv + ' -> ' + P.screen('tv'),
                    'selectors: ' + sel.length + '   focused: ' + document.querySelectorAll('.selector.focus').length,
                    'plugins: ' + (L.Plugins ? (L.Plugins.get() || []).length : '?') +
                        '   appready: ' + !!window.appready
                ])
            }
        }, 1400)

        return true
    }

    function start() {
        if (patch('now')) return true

        var tries = 0
        var timer = setInterval(function () {
            tries++

            if (patch('retry' + tries) || tries > 60) clearInterval(timer)
        }, 250)

        return false
    }

    if (!start() && window.Lampa && window.Lampa.Listener) {
        window.Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') patch('ready')
        })
    }
})()
