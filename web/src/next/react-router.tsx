'use client'

import { useEffect, useMemo, type ComponentProps } from "react";
import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams as useNextSearchParams } from "next/navigation";

type LinkProps = Omit<ComponentProps<typeof NextLink>, "href"> & {
  to: string;
};

type NavigateProps = {
  to: string;
  replace?: boolean;
};

type NavigateOptions = {
  replace?: boolean;
  scroll?: boolean;
};

type SearchParamsInit =
  | URLSearchParams
  | string
  | Record<string, string | number | boolean | null | undefined>;

export function Link({ to, ...props }: LinkProps) {
  return <NextLink href={to || "/"} {...props} />;
}

export function Navigate({ to, replace = false }: NavigateProps) {
  const router = useRouter();

  useEffect(() => {
    if (replace) {
      router.replace(to);
      return;
    }
    router.push(to);
  }, [replace, router, to]);

  return null;
}

export function useNavigate() {
  const router = useRouter();

  return (to: string, options?: NavigateOptions) => {
    if (options?.replace) {
      router.replace(to, { scroll: options.scroll });
      return;
    }
    router.push(to, { scroll: options?.scroll });
  };
}

export function useLocation() {
  const pathname = usePathname() || "/";
  const searchParams = useNextSearchParams();
  const search = searchParams?.toString() || "";

  return useMemo(
    () => ({
      pathname,
      search: search ? `?${search}` : "",
      hash: "",
      key: `${pathname}${search}`,
    }),
    [pathname, search],
  );
}

export function useSearchParams() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const currentParams = useNextSearchParams();

  const params = useMemo(
    () => new URLSearchParams(currentParams?.toString() || ""),
    [currentParams],
  );

  const setSearchParams = (nextValue: SearchParamsInit) => {
    const nextParams =
      nextValue instanceof URLSearchParams
        ? new URLSearchParams(nextValue)
        : typeof nextValue === "string"
          ? new URLSearchParams(nextValue)
          : new URLSearchParams(
              Object.entries(nextValue).flatMap(([key, value]) =>
                value == null ? [] : [[key, String(value)]],
              ),
            );

    const query = nextParams.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return [params, setSearchParams] as const;
}
