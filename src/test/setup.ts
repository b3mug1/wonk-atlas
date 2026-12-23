/** Browser parts the map needs and jsdom does not have. */
if (typeof window !== 'undefined') {
  Object.assign(globalThis, {
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    DOMMatrixReadOnly: class { m22 = 1 },
  })
}
