import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

helper_code = """
const formatEstTime = (mins: number) => {
  if (!mins) return '0 د';
  if (mins < 60) return `${mins} د`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (m === 0) return `${h} س`;
  return `${h} س و ${m} د`;
};

const estimationOptions = (() => {
  const opts = [];
  for (let i = 5; i <= 60; i += 5) opts.push(i);
  for (let i = 90; i <= 240; i += 30) opts.push(i);
  for (let i = 300; i <= 6000; i += 60) opts.push(i);
  return opts;
})();

export function TasksPage() {
"""

content = content.replace("export function TasksPage() {", helper_code)

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)
