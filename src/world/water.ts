import { BoxGeometry, Mesh, MeshLambertMaterial } from 'three'
import type { BaseState } from '../sim/base'
import { DAM_LEFT, DAM_RIGHT, DAM_ROW } from '../sim/map'
import { LOOKS } from './looks'
import { WALL_HEIGHT } from './DamWall'

const time = { value: 0 }
export const flowTime = (seconds: number): void => void (time.value = seconds)

/** Blocky water. Light patches drift along `flow`, so a canal shows its direction. */
export function waterMaterial(flowing: boolean, colour = 0x3f8fa3): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ color: colour })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${flowing ? 'attribute vec2 flow;' : ''}\nvarying vec2 vFlow; varying vec3 vAt;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz; vFlow = ${flowing ? 'flow' : 'vec2(0.)'};`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float time; varying vec2 vFlow; varying vec3 vAt;\nfloat rnd(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${
          flowing
            ? `vec2 at = floor((vAt.xz - vFlow * floor(time * 8.) * .1) * 10. + .01);
        float along = dot(at, vFlow), across = dot(at, vec2(vFlow.y, -vFlow.x));
        float foam = step(.8, rnd(vec2(floor(along / 3.), across)));
        diffuseColor.rgb = mix(diffuseColor.rgb * (.9 + .2 * rnd(at)), vec3(.62, .85, .88), foam * .4);`
            : `vec2 at = floor(vAt.xz * 5.);
        float wave = sin(at.x * .55 + time * .7 + sin(at.y * .8 + time * .5) * 1.6);
        float glint = step(.978, rnd(vec2(floor(at.x / 3.), at.y + floor(time * .8 + rnd(at.yy) * 9.) * 7.)));
        diffuseColor.rgb = mix(diffuseColor.rgb * (.94 + .09 * wave), vec3(.72, .9, .92), glint * .28);`
        }`,
      )
  }
  return material
}

/** The lake behind the dam. It rises when the dam is raised. */
export class Lake {
  readonly mesh: Mesh
  private level: number

  constructor(state: BaseState) {
    const [left, right] = [DAM_LEFT - 3, DAM_RIGHT + 4]
    this.mesh = new Mesh(new BoxGeometry(right - left, 0.1, DAM_ROW + 6.2), waterMaterial(false, LOOKS[state.place].lake))
    this.mesh.position.set((left + right) / 2, 0, (DAM_ROW - 5.8) / 2)
    this.mesh.receiveShadow = true
    this.level = lakeHeight(state.damLevel)
  }

  get height(): number {
    return this.level
  }

  update(state: BaseState, seconds: number): void {
    const goal = lakeHeight(state.damLevel)
    this.level += (goal - this.level) * Math.min(1, seconds * 0.9)
    this.mesh.position.y = this.level
  }
}
const lakeHeight = (damLevel: number): number => WALL_HEIGHT[damLevel - 1]! - 0.35
