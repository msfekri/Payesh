import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

print("Categories variable exists:", "filterCategories" in content)
print("Filter UI exists:", "فیلترهای زمانی سریع" in content)

