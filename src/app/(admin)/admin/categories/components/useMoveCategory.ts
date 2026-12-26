import { useLayoutEffect, useRef } from "react";
import { toast } from "sonner";

import { useAppDispatch } from "@/hooks/hooks";
import { sortCategories } from "@/lib/category-order";
import handleErrors, { ErrorResponse } from "@/lib/handle-error";
import { categoryApi, useReorderCategoriesMutation } from "@/redux/service/categories";
import { ICategory } from "@/redux/service/categories/type";
import { AppDispatch, RootState } from "@/redux/store";

/** Puts new priorities into every category list that is loaded, without asking the server again. */
const showPriorities = (priorities: Map<string, number>) => (dispatch: AppDispatch, getState: () => RootState) => {
  for (const { endpointName, originalArgs } of categoryApi.util.selectInvalidatedBy(getState(), ["category"])) {
    if (endpointName !== "getCategories") continue;
    dispatch(
      categoryApi.util.updateQueryData("getCategories", originalArgs, (list) => {
        for (const cat of list.data) cat.priority = priorities.get(cat.id) ?? cat.priority;
        list.data = sortCategories(list.data);
      })
    );
  }
};

/**
 * Moves one of the main categories up (-1) or down (1). The list on the screen changes at once
 * and is saved behind it, one request at a time: several quick clicks end in the order shown last.
 * `mains` must stay the same array until the list changes.
 */
export function useMoveCategory(mains: ICategory[]) {
  const dispatch = useAppDispatch();
  const [saveOrder] = useReorderCategoriesMutation();
  // The next click can come before the list is drawn again: it goes on from here
  const current = useRef(mains);
  useLayoutEffect(() => {
    current.current = mains;
  }, [mains]);
  const waiting = useRef<string[] | null>(null);
  const saving = useRef(false);

  return async (id: string, step: -1 | 1) => {
    const list = [...current.current];
    const from = list.findIndex((cat) => cat.id === id);
    const to = from + step;
    if (from < 0 || to < 0 || to >= list.length) return;

    // The numbers stay and the categories change places; new numbers only when two are the same
    const numbers = list.map((cat) => cat.priority ?? 0);
    const allDifferent = numbers.every((number, i) => i === 0 || number > numbers[i - 1]);
    [list[from], list[to]] = [list[to], list[from]];
    current.current = list.map((cat, i) => ({ ...cat, priority: allDifferent ? numbers[i] : i + 1 }));
    dispatch(showPriorities(new Map(current.current.map((cat) => [cat.id, cat.priority ?? 0]))));

    waiting.current = list.map((cat) => cat.id);
    if (saving.current) return;
    saving.current = true;
    try {
      while (waiting.current) {
        const order = waiting.current;
        waiting.current = null;
        const saved = await saveOrder(order).unwrap();
        if (!waiting.current) dispatch(showPriorities(new Map(saved.data.map((cat) => [cat.id, cat.priority]))));
      }
      toast.success("Category order saved!", { id: "category-order" }); // one message for many clicks
    } catch (error) {
      console.error(error);
      waiting.current = null;
      handleErrors(error as ErrorResponse);
      dispatch(categoryApi.util.invalidateTags(["category"])); // back to the order in the database
    } finally {
      saving.current = false;
    }
  };
}
