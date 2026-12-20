with open('src/pages/PlannerPage.tsx', 'r') as f:
    text = f.read()

def check(text):
    stack = []
    lines = text.split('\n')
    for i, line in enumerate(lines):
        for j, c in enumerate(line):
            if c in '{[(':
                stack.append((c, i+1))
            elif c in '}])':
                if not stack:
                    print(f"Unmatched closing '{c}' at line {i+1}")
                    return
                top, _ = stack.pop()
                if (c == '}' and top != '{') or \
                   (c == ']' and top != '[') or \
                   (c == ')' and top != '('):
                    print(f"Mismatched closing '{c}' at line {i+1}. Expected to match '{top}' from line {_}")
                    return
    if stack:
        print("Unmatched opening brackets:", stack)
    else:
        print("All brackets match!")

check(text)
