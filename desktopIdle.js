/**
 * This file is part of Hide Top Bar
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Signals from 'resource:///org/gnome/shell/misc/signals.js';

import * as Convenience from './convenience.js';

// Watches the idle state of the desktop: no focused window and no keyboard
// or mouse input for idle-desktop-delay seconds. Emits 'status-changed' with
// the new boolean whenever the idle state changes.
export class DesktopIdle extends Signals.EventEmitter {

    constructor(settings) {
        super();

        this._settings = settings;
        this._signalsHandler = new Convenience.GlobalSignalsHandler();
        this._idleMonitor = global.backend.get_core_idle_monitor();
        this._activeWatchId = 0;
        this._idle = false;
        this._enabled = false;
    }

    enable() {
        if (this._enabled)
            return;
        this._enabled = true;

        this._signalsHandler.addWithLabel('enabled',
            [
                global.display,
                'notify::focus-window',
                () => this._update()
            ],
            [
                this._settings,
                'changed::idle-desktop-delay',
                () => this._update()
            ]
        );

        this._update();
    }

    disable() {
        this._enabled = false;
        this._signalsHandler.disconnectWithLabel('enabled');
        this._signalsHandler.disconnectWithLabel('idleTimeout');
        this._removeActiveWatch();
        // Reset silently: whatever replaces this mode decides itself whether
        // the bar should be shown.
        this._idle = false;
    }

    destroy() {
        this.disable();
        this._signalsHandler.destroy();
    }

    isIdle() {
        return this._idle;
    }

    _onDesktop() {
        const win = global.display.focus_window;
        // DESKTOP-type windows belong to desktop-icons extensions, so they
        // count as no window (same rule as the hide-cursor extension's
        // only-when-no-window-focused option).
        return !win || win.get_window_type() === Meta.WindowType.DESKTOP;
    }

    _delayMs() {
        return Math.max(
            100,
            Math.round(this._settings.get_double('idle-desktop-delay') * 1000)
        );
    }

    _update() {
        if (!this._enabled)
            return;

        if (!this._onDesktop()) {
            this._signalsHandler.disconnectWithLabel('idleTimeout');
            this._removeActiveWatch();
            this._setIdle(false);
            return;
        }

        // While idle the active watch wakes us on the next input.
        if (this._idle)
            return;

        this._arm(this._delayMs());
    }

    _arm(ms) {
        this._signalsHandler.disconnectWithLabel('idleTimeout');
        this._signalsHandler.addTimeout('idleTimeout', ms, () => {
            this._check();
            return GLib.SOURCE_REMOVE;
        });
    }

    // Runs at the earliest one full delay after entering the desktop state,
    // so the bar hides at least `delay` after both entering the desktop and
    // the last input.
    _check() {
        if (!this._enabled || !this._onDesktop())
            return;

        const idleMs = this._idleMonitor.get_idletime();
        const delay = this._delayMs();
        if (idleMs >= delay) {
            this._setIdle(true);
            // Fires once on the next input; Mutter removes the watch itself.
            this._activeWatchId = this._idleMonitor.add_user_active_watch(() => {
                this._activeWatchId = 0;
                this._setIdle(false);
                this._update();
            });
        } else {
            this._arm(delay - idleMs);
        }
    }

    _removeActiveWatch() {
        if (this._activeWatchId) {
            this._idleMonitor.remove_watch(this._activeWatchId);
            this._activeWatchId = 0;
        }
    }

    _setIdle(idle) {
        if (idle === this._idle)
            return;
        this._idle = idle;
        this.emit('status-changed', idle);
    }
};

// The panel box keeps its place and its strut, like stock GNOME, so windows
// never go under the bar and are never resized. On the idle desktop only
// Main.panel (the child of Main.layoutManager.panelBox) slides up out of the
// screen via translation_y. LayoutManager computes the strut from the panel
// box, not from its child, so the strut does not change.
export class DesktopIdleManager {

    constructor(settings) {
        this._settings = settings;
        this._desktopIdle = new DesktopIdle(settings);
        this._statusId = this._desktopIdle.connect(
            'status-changed',
            (emitter, idle) => this._onStatusChanged(idle)
        );
        this._desktopIdle.enable();
    }

    _onStatusChanged(idle) {
        const duration = this._settings.get_double('animation-time-autohide') * 1000;

        if (idle) {
            // Keep the bar while the overview is visible, a panel menu is open
            // or an open menu or modal dialog holds a grab: any input that
            // closes it restarts the idle timer.
            if (Main.overview.visible
                || Main.panel.menuManager.activeMenu
                || global.stage.get_grab_actor() !== null)
                return;

            Main.panel.ease({
                translation_y: -Main.panel.height,
                duration,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD
            });
        } else {
            Main.panel.ease({
                translation_y: 0,
                duration,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD
            });
        }
    }

    destroy() {
        this._desktopIdle.disconnect(this._statusId);
        this._desktopIdle.destroy();
        Main.panel.remove_all_transitions();
        Main.panel.translation_y = 0;
    }
};
