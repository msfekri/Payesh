import re

with open('src/pages/TasksPage.tsx', 'r') as f:
    content = f.read()

# Add lucide icons
lucide_import = "import { X, Plus, Trash2, ChevronDown, ChevronLeft, ChevronRight, Pencil, Archive, ArchiveRestore, Filter, Search, ChevronsDown, ChevronsUp , Network, Bookmark, Save, Trash } from 'lucide-react';"
content = re.sub(r"import \{ X, Plus, Trash2, ChevronDown, ChevronLeft, ChevronRight, Pencil, Archive, ArchiveRestore, Filter, Search, ChevronsDown, ChevronsUp , Network\} from 'lucide-react';", lucide_import, content)

# Extract store vars
if "addSavedFilter" not in content:
    content = content.replace("addTask, reorderTask, addWeeklyRoutine } = useAppStore();", "addTask, reorderTask, addWeeklyRoutine, savedFilters, addSavedFilter, deleteSavedFilter } = useAppStore();")
    content = content.replace("addTask, reorderTask, addWeeklyRoutine, weeklyRoutines } = useAppStore();", "addTask, reorderTask, addWeeklyRoutine, weeklyRoutines, savedFilters, addSavedFilter, deleteSavedFilter } = useAppStore();")

with open('src/pages/TasksPage.tsx', 'w') as f:
    f.write(content)

print("done")
