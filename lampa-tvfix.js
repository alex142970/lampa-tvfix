/**
 * Lampa TV-fix — принудительно включает режим телевизора, если Lampa
 * не распознала Apple TV (Platform.get() == '' / "noname").
 *
 * Причина бага в Lampa 3.4.9: platform='apple_tv' ставится только если в UA есть
 * "ipad" И вьюпорт ровно 1920x1080 (src/core/platform.js). На 720p-вьюпорте
 * (Apple TV HD и др.) платформа пустая, а класс .focus в Controller.focus()
 * навешивается только внутри if (Platform.screen('tv')) — поэтому нет подсветки,
 * а DeviceInput.canClick() режет нажатия.
 *
 * Плагин правит Storage('platform'), чтобы согласованно работали Platform.tv(),
 * Platform.screen('tv') и Platform.is('apple_tv'), плюс подстраховывается
 * переопределением функций и восстановлением pointer-events.
 */
(function () {
    if (window.__lampa_tvfix) return

    window.__lampa_tvfix = true

    function patch() {
        if (!window.Lampa || !window.Lampa.Platform || !window.Lampa.Storage) {
            return false
        }

        var P = window.Lampa.Platform
        var S = window.Lampa.Storage

        // 1. Главное: сообщаем приложению платформу. tv() читает Storage,
        //    поэтому одного этого достаточно, чтобы screen('tv') стал true.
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

        // 4. Классы body, которые успели выставиться при старте
        var body = document.body

        body.classList.remove(
            'platform--noname', 'platform--apple', 'platform--browser',
            'platform--android', 'mouse--controll', 'true--mobile', 'touch-device'
        )
        body.classList.add('platform--apple_tv')

        // 5. HoverSwitcher глушит pointer-events после первого нажатия пульта
        //    (src/core/switcher.js). Возвращаем кликам возможность попадать в элементы.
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
        var press = function (code) {
            var e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true })

            Object.defineProperty(e, 'keyCode', { get: function () { return code } })
            Object.defineProperty(e, 'which', { get: function () { return code } })

            window.dispatchEvent(e)
        }

        setTimeout(function () { press(40) }, 500)
        setTimeout(function () { press(38) }, 900)

        console.log('TV-fix', 'tv mode forced, platform =', S.get('platform'))

        return true
    }

    function start() {
        if (patch()) return

        var tries = 0
        var timer = setInterval(function () {
            tries++

            if (patch() || tries > 40) clearInterval(timer)
        }, 250)
    }

    if (window.appready) start()
    else window.Lampa && window.Lampa.Listener
        ? window.Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') start()
        })
        : setTimeout(start, 3000)
})()
