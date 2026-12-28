'use strict'

// 共享的最小 React 桩：客户端集成代码只需要这些成员做模块级取值和注册，
// 这些测试不渲染 React 组件。
const ReactStub = {
  createElement: () => null,
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
  useRef: (initial) => ({ current: initial }),
  useMemo: (factory) => factory(),
  useCallback: (callback) => callback,
  useLayoutEffect: () => {},
}

module.exports = {
  ReactStub,
  require(name) {
    if (name === 'react') return ReactStub
    throw new Error(`unexpected value import: ${name}`)
  },
}
