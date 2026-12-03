<template>
  <span class="control-backdrop"><slot /></span>
</template>

<style scoped>
.control-backdrop {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  border-radius: var(--radius-control);
  background:
    linear-gradient(
      var(--card-background-color, var(--bg)),
      var(--card-background-color, var(--bg))
    ),
    var(--bg);
  white-space: normal;
}

.control-backdrop::before {
  content: "";
  position: absolute;
  inset-block: 0;
  inset-inline-end: calc(100% - var(--radius-control));
  inline-size: calc(var(--space-lg) + var(--radius-control));
  background:
    linear-gradient(to left, var(--card-background-color, var(--bg)), transparent),
    linear-gradient(to left, var(--bg), transparent);
  pointer-events: none;
}

.control-backdrop :deep(.copy-button) {
  position: static;
}
</style>
