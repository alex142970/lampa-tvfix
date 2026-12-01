/**
 * Lampa TV-fix — принудительно включает режим телевизора,
 * если Lampa не распознала устройство (Platform.get() == '' / "noname").
 *
 * Симптомы, которые лечит:
 *   - не подсвечиваются активные пункты меню (нет класса .focus);
 *   - стрелки/ОК на пульте «не переключают» разделы;
 *   - в заголовке консоли нет приставки «· Apple_tv» (или другой платформы).
 *
 * Подключение: Настройки -> Расширения -> добавить плагин по URL
 *              (файл должен отдаваться с Content-Type: application/javascript по https).
 */
(function () {
    function patch() {
        if (!window.Lampa || !window.Lampa.Platform) return

        var P = window.Lampa.Platform
        var S = window.Lampa.Storage

        // 1. Убеждаем Lampa, что это телевизор.
        //    Controller.focus() ставит класс .focus только при Platform.screen('tv') === true,
        //    а DeviceInput.canClick() пускает клики только на tv()/browser/desktop/touch.
        P.tv = function () { return true }

        P.screen = function (need) {
            if (need == 'tv') return true
            if (need == 'mobile') return false
            if (need == 'light') return !!S.field('light_version')
            return false
        }

        // 2. Навигация пультом (третий аргумент true = не дёргать слушатель,
        //    иначе device_input.js перезагрузит страницу).
        S.set('is_true_mobile', false, true)
        S.set('navigation_type', 'controll', true)

        // 3. Приводим классы body к тому виду, какой был бы при нормальном определении.
        var body = document.body

        body.classList.remove(
            'platform--noname', 'platform--apple', 'platform--browser',
            'platform--android', 'mouse--controll', 'true--mobile', 'touch-device'
        )
        body.classList.add('platform--apple_tv')

        // 4. Заставляем приложение заново применить фокус к текущему экрану.
        var press = function (code) {
            var e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true })

            Object.defineProperty(e, 'keyCode', { get: function () { return code } })
            Object.defineProperty(e, 'which', { get: function () { return code } })

            window.dispatchEvent(e)
        }

        setTimeout(function () { press(40) }, 400) // вниз
        setTimeout(function () { press(38) }, 800) // вверх

        console.log('TV-fix', 'platform forced to tv mode')
    }

    if (window.appready) {
        patch()
    } else {
        var timer = setInterval(function () {
            if (window.appready) {
                clearInterval(timer)
                patch()
            }
        }, 250)

        // страховка, если appready так и не придёт
        setTimeout(function () { clearInterval(timer); patch() }, 15000)
    }
})()
