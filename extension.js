/**
 * This file is part of Hide Top Bar
 *
 * Copyright 2020 Thomas Vogt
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


import * as PanelVisibilityManager from './panelVisibilityManager.js';
import * as DesktopIdle from './desktopIdle.js';
import * as Convenience from './convenience.js';
const DEBUG = Convenience.DEBUG;

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

let mSettings = null;
let mManager = null;
let mModeChangedId = 0;

export default class HideTopBarExtension extends Extension {
    constructor(metadata) {
        super(metadata);
        console.log(`Initiating ${this.uuid}`);
    }

    enable() {
        DEBUG("enable()");
        mSettings = this.getSettings();
        this._createManager();
        mModeChangedId = mSettings.connect(
            'changed::hide-on-idle-desktop',
            () => {
                mManager.destroy();
                this._createManager();
            }
        );
    }

    // The idle-desktop mode keeps the stock GNOME panel, so it replaces
    // PanelVisibilityManager instead of running next to it.
    _createManager() {
        if (mSettings.get_boolean('hide-on-idle-desktop'))
            mManager = new DesktopIdle.DesktopIdleManager(mSettings);
        else
            mManager = new PanelVisibilityManager.PanelVisibilityManager(
                mSettings,
            );
    }

    disable() {
        DEBUG("disable()");
        mSettings.disconnect(mModeChangedId);
        mModeChangedId = 0;
        mManager.destroy();

        mManager = null;
        mSettings = null;
    }
}
