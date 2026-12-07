import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

/** Render trang / component trong QueryClient (khong retry) + router (path ":param" neu can). */
export function renderPage(ui, { route = "/", path } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const tree = path ? (
    <Routes>
      <Route path={path} element={ui} />
      <Route path="*" element={<p>Trang khác</p>} />
    </Routes>
  ) : (
    ui
  );
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[route]}>{tree}</MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

/** Ket qua hook react-query gia (useQuery / useMutation) cho vi.mock. */
export const queryResult = (data, extra = {}) => ({ data, isLoading: false, isFetching: false, isError: false, error: null, refetch: () => {}, ...extra });
export const mutationResult = (extra = {}) => ({ mutate: () => {}, mutateAsync: async () => ({}), isPending: false, variables: undefined, error: null, ...extra });
