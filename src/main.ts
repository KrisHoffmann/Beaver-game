import '@fontsource/zilla-slab/latin-600.css'
import { claimTab } from './tab'
import { Game } from './game/Game'

claimTab()
new Game(document.getElementById('stage')!)
