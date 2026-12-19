import { useRef, useState } from "react";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Input } from "@workspace/ui/components/input";
import { useTodoStore } from "../../stores/todos";

/**
 * The Todo app surface. Keyboard-first: Enter adds, Esc clears the draft,
 * ArrowUp/Down rove focus across the list's controls, Delete removes the
 * focused task's row. Mouse paths are equivalent (checkbox, 删除 button).
 */
export function TodoApp() {
  const todos = useTodoStore((s) => s.todos);
  const add = useTodoStore((s) => s.add);
  const toggle = useTodoStore((s) => s.toggle);
  const remove = useTodoStore((s) => s.remove);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const remaining = todos.filter((todo) => !todo.done).length;

  function handleAdd() {
    add(draft);
    setDraft("");
    inputRef.current?.focus();
  }

  function handleListKeyDown(event: React.KeyboardEvent<HTMLUListElement>) {
    const controls = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>("[data-todo-control]") ?? [],
    );
    if (controls.length === 0) return;
    const index = controls.indexOf(document.activeElement as HTMLElement);

    if (event.key === "ArrowDown") {
      event.preventDefault();
      controls[index === -1 ? 0 : (index + 1) % controls.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      controls[index === -1 ? controls.length - 1 : (index - 1 + controls.length) % controls.length]?.focus();
    } else if (event.key === "Delete" && index !== -1) {
      const id = controls[index].getAttribute("data-todo-id");
      if (id) remove(id);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          autoFocus
          value={draft}
          placeholder="添加任务，回车确认…"
          aria-label="新任务标题"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            // App-level keys win: Escape clears the draft and stays in the
            // app (stopPropagation keeps the global layer out of it).
            if (event.key === "Enter") handleAdd();
            if (event.key === "Escape") {
              event.stopPropagation();
              setDraft("");
            }
          }}
        />
        <Button onClick={handleAdd} disabled={!draft.trim()}>
          添加
        </Button>
      </div>

      {todos.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground" role="status">
          没有任务，输入并回车添加第一条
        </p>
      ) : (
        <>
          <ul
            ref={listRef}
            aria-label="任务列表"
            className="flex flex-col gap-1"
            onKeyDown={handleListKeyDown}
          >
            {todos.map((todo) => (
              <li
                key={todo.id}
                className="flex items-center gap-3 rounded-lg border border-transparent px-3 py-2 transition-colors hover:bg-muted/40"
              >
                <Checkbox
                  checked={todo.done}
                  onCheckedChange={() => toggle(todo.id)}
                  data-todo-control
                  data-todo-id={todo.id}
                  aria-label={`标记「${todo.title}」为${todo.done ? "未完成" : "完成"}`}
                />
                <span
                  className={`min-w-0 flex-1 truncate text-sm ${
                    todo.done ? "text-muted-foreground line-through" : ""
                  }`}
                >
                  {todo.title}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                  data-todo-control
                  data-todo-id={todo.id}
                  aria-label={`删除「${todo.title}」`}
                  onClick={() => remove(todo.id)}
                >
                  删除
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground" role="status">
            {todos.length} 项任务 · {remaining} 项待完成
          </p>
        </>
      )}
    </div>
  );
}
