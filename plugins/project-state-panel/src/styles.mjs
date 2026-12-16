/* The panel stylesheet, injected once by the page. */
import { BASE } from './styles/base.mjs'
import { BUILD } from './styles/build.mjs'
import { REQUIREMENTS } from './styles/requirements.mjs'
import { SHELL } from './styles/shell.mjs'

import { layout } from './styles/layout.mjs'
export const CSS = ['\n', BASE, SHELL, REQUIREMENTS, BUILD, layout].join('')
