export interface KnownSymbolExport {
  symbol: string;
  module: string;
  isDefault?: boolean;
  isType?: boolean;
  description?: string;
}

export const REACT_TYPING_LIB = `
declare module 'react' {
  export type ReactNode =
    | ReactElement<any, any>
    | string
    | number
    | boolean
    | null
    | undefined
    | Iterable<ReactNode>;

  export interface ReactElement<P = any, T extends string | JSXElementConstructor<any> = any> {
    type: T;
    props: P;
    key: string | null;
  }

  export type JSXElementConstructor<P> =
    | ((props: P) => ReactNode)
    | (new (props: P) => Component<P, any>);

  export type FC<P = {}> = FunctionComponent<P>;
  export interface FunctionComponent<P = {}> {
    (props: P): ReactNode;
    displayName?: string;
  }

  export type PropsWithChildren<P = unknown> = P & { children?: ReactNode };
  export type SetStateAction<S> = S | ((prevState: S) => S);
  export type Dispatch<A> = (value: A) => void;
  export type DependencyList = readonly unknown[];
  export type EffectCallback = () => void | (() => void);

  export interface RefObject<T> {
    readonly current: T | null;
  }
  export interface MutableRefObject<T> {
    current: T;
  }

  export interface ErrorInfo {
    componentStack?: string | null;
  }

  export class Component<P = {}, S = {}> {
    props: Readonly<P>;
    state: Readonly<S>;
    constructor(props: P);
    setState<K extends keyof S>(
      state: ((prevState: Readonly<S>, props: Readonly<P>) => Pick<S, K> | S | null) | (Pick<S, K> | S | null),
      callback?: () => void
    ): void;
    render(): ReactNode;
  }

  export function useState<S>(initialState: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
  export function useState<S = undefined>(): [S | undefined, Dispatch<SetStateAction<S | undefined>>];
  export function useEffect(effect: EffectCallback, deps?: DependencyList): void;
  export function useLayoutEffect(effect: EffectCallback, deps?: DependencyList): void;
  export function useMemo<T>(factory: () => T, deps: DependencyList): T;
  export function useCallback<T extends Function>(callback: T, deps: DependencyList): T;
  export function useRef<T>(initialValue: T): MutableRefObject<T>;
  export function useRef<T>(initialValue: T | null): RefObject<T>;
  export function useRef<T = undefined>(): MutableRefObject<T | undefined>;
  export function useReducer<S, A>(
    reducer: (prevState: S, action: A) => S,
    initialArg: S
  ): [S, Dispatch<A>];
  export function useContext<T>(context: Context<T>): T;
  export function createContext<T>(defaultValue: T): Context<T>;
  export function memo<P extends object>(Component: FunctionComponent<P>): FunctionComponent<P>;
  export function forwardRef<T, P = {}>(
    render: (props: P, ref: RefObject<T>) => ReactNode
  ): FunctionComponent<P & { ref?: RefObject<T> }>;
  export function Fragment(props: { children?: ReactNode }): ReactNode;
  export function StrictMode(props: { children?: ReactNode }): ReactNode;

  export interface Context<T> {
    Provider: FunctionComponent<{ value: T; children?: ReactNode }>;
    Consumer: FunctionComponent<{ children: (value: T) => ReactNode }>;
    displayName?: string;
  }

  export interface ChangeEvent<T = Element> {
    target: T & { value: string; checked?: boolean; name?: string };
    currentTarget: T;
    preventDefault(): void;
  }

  export interface FormEvent<T = Element> {
    target: T;
    currentTarget: T;
    preventDefault(): void;
    stopPropagation(): void;
  }

  export interface MouseEvent<T = Element> {
    target: T;
    currentTarget: T;
    preventDefault(): void;
    stopPropagation(): void;
  }

  const React: {
    useState: typeof useState;
    useEffect: typeof useEffect;
    useMemo: typeof useMemo;
    useCallback: typeof useCallback;
    useRef: typeof useRef;
    useReducer: typeof useReducer;
    useContext: typeof useContext;
    createContext: typeof createContext;
    memo: typeof memo;
    Component: typeof Component;
    Fragment: typeof Fragment;
  };
  export default React;
}

declare module 'react/jsx-runtime' {
  import { ReactNode } from 'react';
  export function jsx(type: any, props: any, key?: any): any;
  export function jsxs(type: any, props: any, key?: any): any;
  export function Fragment(props: { children?: ReactNode }): ReactNode;
}

declare global {
  namespace JSX {
    type Element = import('react').ReactElement<any, any>;
    interface IntrinsicElements {
      [elemName: string]: any;
    }
    interface IntrinsicAttributes {
      key?: string | number | bigint | null;
    }
  }
}
`;

export const REACT_DOM_TYPING_LIB = `
declare module 'react-dom/client' {
  import { ReactNode } from 'react';
  export interface Root {
    render(children: ReactNode): void;
    unmount(): void;
  }
  export function createRoot(container: Element | DocumentFragment): Root;
}
`;

export const REACT_NATIVE_TYPING_LIB = `
declare module 'react-native' {
  import { FC, ReactNode, ReactElement } from 'react';

  export type DimensionValue = number | 'auto' | \`\${number}%\`;

  export interface FlexStyle {
    alignContent?: 'flex-start' | 'flex-end' | 'center' | 'stretch' | 'space-between' | 'space-around';
    alignItems?: 'flex-start' | 'flex-end' | 'center' | 'stretch' | 'baseline';
    alignSelf?: 'auto' | 'flex-start' | 'flex-end' | 'center' | 'stretch' | 'baseline';
    aspectRatio?: number;
    borderWidth?: number;
    bottom?: DimensionValue;
    display?: 'none' | 'flex';
    flex?: number;
    flexBasis?: DimensionValue;
    flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
    flexGrow?: number;
    flexShrink?: number;
    flexWrap?: 'wrap' | 'nowrap' | 'wrap-reverse';
    gap?: number;
    rowGap?: number;
    columnGap?: number;
    height?: DimensionValue;
    justifyContent?: 'flex-start' | 'flex-end' | 'center' | 'space-between' | 'space-around' | 'space-evenly';
    left?: DimensionValue;
    margin?: DimensionValue;
    marginBottom?: DimensionValue;
    marginHorizontal?: DimensionValue;
    marginLeft?: DimensionValue;
    marginRight?: DimensionValue;
    marginTop?: DimensionValue;
    marginVertical?: DimensionValue;
    maxHeight?: DimensionValue;
    maxWidth?: DimensionValue;
    minHeight?: DimensionValue;
    minWidth?: DimensionValue;
    overflow?: 'visible' | 'hidden' | 'scroll';
    padding?: DimensionValue;
    paddingBottom?: DimensionValue;
    paddingHorizontal?: DimensionValue;
    paddingLeft?: DimensionValue;
    paddingRight?: DimensionValue;
    paddingTop?: DimensionValue;
    paddingVertical?: DimensionValue;
    position?: 'absolute' | 'relative';
    right?: DimensionValue;
    top?: DimensionValue;
    width?: DimensionValue;
    zIndex?: number;
  }

  export interface ViewStyle extends FlexStyle {
    backgroundColor?: string;
    borderBottomColor?: string;
    borderBottomWidth?: number;
    borderColor?: string;
    borderLeftWidth?: number;
    borderRadius?: number;
    borderRightWidth?: number;
    borderStyle?: 'solid' | 'dotted' | 'dashed';
    borderTopColor?: string;
    borderTopWidth?: number;
    elevation?: number;
    opacity?: number;
    shadowColor?: string;
    shadowOffset?: { width: number; height: number };
    shadowOpacity?: number;
    shadowRadius?: number;
  }

  export interface TextStyle extends ViewStyle {
    color?: string;
    fontFamily?: string;
    fontSize?: number;
    fontStyle?: 'normal' | 'italic';
    fontWeight?: 'normal' | 'bold' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900';
    letterSpacing?: number;
    lineHeight?: number;
    textAlign?: 'auto' | 'left' | 'right' | 'center' | 'justify';
    textDecorationLine?: 'none' | 'underline' | 'line-through' | 'underline line-through';
    textTransform?: 'none' | 'capitalize' | 'uppercase' | 'lowercase';
  }

  export interface ImageStyle extends FlexStyle {
    borderRadius?: number;
    opacity?: number;
    resizeMode?: 'cover' | 'contain' | 'stretch' | 'repeat' | 'center';
    tintColor?: string;
  }

  export type StyleProp<T> = T | T[] | false | null | undefined;
  type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

  export const StyleSheet: {
    create<T extends NamedStyles<T> | NamedStyles<any>>(styles: T): T;
    flatten<T>(style: StyleProp<T>): T;
    hairlineWidth: number;
    absoluteFillObject: ViewStyle;
  };

  export interface ViewProps {
    style?: StyleProp<ViewStyle>;
    children?: ReactNode;
    testID?: string;
    accessible?: boolean;
    accessibilityLabel?: string;
    onLayout?: (event: any) => void;
  }
  export const View: FC<ViewProps>;
  export const SafeAreaView: FC<ViewProps>;

  export interface TextProps {
    style?: StyleProp<TextStyle>;
    children?: ReactNode;
    numberOfLines?: number;
    ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip';
    selectable?: boolean;
    onPress?: () => void;
    testID?: string;
  }
  export const Text: FC<TextProps>;

  export interface TouchableOpacityProps extends ViewProps {
    onPress?: () => void;
    onLongPress?: () => void;
    disabled?: boolean;
    activeOpacity?: number;
  }
  export const TouchableOpacity: FC<TouchableOpacityProps>;

  export interface PressableProps extends Omit<ViewProps, 'style'> {
    style?: StyleProp<ViewStyle> | ((state: { pressed: boolean; hovered?: boolean }) => StyleProp<ViewStyle>);
    children?: ReactNode | ((state: { pressed: boolean; hovered?: boolean }) => ReactNode);
    onPress?: () => void;
    onLongPress?: () => void;
    disabled?: boolean;
  }
  export const Pressable: FC<PressableProps>;

  export interface ScrollViewProps extends ViewProps {
    horizontal?: boolean;
    showsVerticalScrollIndicator?: boolean;
    showsHorizontalScrollIndicator?: boolean;
    contentContainerStyle?: StyleProp<ViewStyle>;
    refreshControl?: ReactElement;
    keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
  }
  export const ScrollView: FC<ScrollViewProps>;

  export interface TextInputProps {
    value?: string;
    defaultValue?: string;
    onChangeText?: (text: string) => void;
    onBlur?: () => void;
    onFocus?: () => void;
    onSubmitEditing?: () => void;
    placeholder?: string;
    placeholderTextColor?: string;
    secureTextEntry?: boolean;
    multiline?: boolean;
    numberOfLines?: number;
    keyboardType?: 'default' | 'email-address' | 'numeric' | 'phone-pad' | 'url';
    autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
    autoCorrect?: boolean;
    editable?: boolean;
    style?: StyleProp<TextStyle>;
    testID?: string;
  }
  export const TextInput: FC<TextInputProps>;

  export interface ActivityIndicatorProps extends ViewProps {
    animating?: boolean;
    color?: string;
    size?: 'small' | 'large' | number;
  }
  export const ActivityIndicator: FC<ActivityIndicatorProps>;

  export interface RefreshControlProps {
    refreshing: boolean;
    onRefresh?: () => void;
    tintColor?: string;
    colors?: string[];
    title?: string;
  }
  export const RefreshControl: FC<RefreshControlProps>;

  export interface ImageProps {
    source: { uri: string } | number;
    style?: StyleProp<ImageStyle>;
    resizeMode?: 'cover' | 'contain' | 'stretch' | 'repeat' | 'center';
    accessibilityLabel?: string;
  }
  export const Image: FC<ImageProps>;

  export interface ListRenderItemInfo<ItemT> {
    item: ItemT;
    index: number;
  }
  export type ListRenderItem<ItemT> = (info: ListRenderItemInfo<ItemT>) => ReactElement | null;

  export interface FlatListProps<ItemT> extends ViewProps {
    data: readonly ItemT[] | null | undefined;
    renderItem: ListRenderItem<ItemT>;
    keyExtractor?: (item: ItemT, index: number) => string;
    ItemSeparatorComponent?: FC<any> | ReactElement | null;
    ListEmptyComponent?: FC<any> | ReactElement | null;
    ListHeaderComponent?: FC<any> | ReactElement | null;
    ListFooterComponent?: FC<any> | ReactElement | null;
    contentContainerStyle?: StyleProp<ViewStyle>;
    horizontal?: boolean;
    numColumns?: number;
    onEndReached?: ((info: { distanceFromEnd: number }) => void) | null;
    onEndReachedThreshold?: number;
    refreshing?: boolean;
    onRefresh?: (() => void) | null;
    initialNumToRender?: number;
    maxToRenderPerBatch?: number;
    windowSize?: number;
    removeClippedSubviews?: boolean;
  }
  export function FlatList<ItemT = any>(props: FlatListProps<ItemT>): ReactElement | null;

  export interface SectionListData<ItemT, SectionT = Record<string, any>> {
    title?: string;
    data: readonly ItemT[];
    key?: string;
  }
  export interface SectionListProps<ItemT, SectionT = Record<string, any>> extends ViewProps {
    sections: readonly (SectionListData<ItemT, SectionT> & SectionT)[];
    renderItem: (info: { item: ItemT; index: number; section: SectionListData<ItemT, SectionT> & SectionT }) => ReactElement | null;
    renderSectionHeader?: (info: { section: SectionListData<ItemT, SectionT> & SectionT }) => ReactElement | null;
    keyExtractor?: (item: ItemT, index: number) => string;
    ListEmptyComponent?: FC<any> | ReactElement | null;
    ItemSeparatorComponent?: FC<any> | ReactElement | null;
    stickySectionHeadersEnabled?: boolean;
    contentContainerStyle?: StyleProp<ViewStyle>;
  }
  export function SectionList<ItemT = any, SectionT = Record<string, any>>(
    props: SectionListProps<ItemT, SectionT>
  ): ReactElement | null;

  export const Platform: {
    OS: 'ios' | 'android' | 'web' | 'windows' | 'macos';
    Version: number | string;
    select<T>(specifics: { ios?: T; android?: T; web?: T; default?: T }): T;
  };

  export const Dimensions: {
    get(dim: 'window' | 'screen'): { width: number; height: number; scale: number; fontScale: number };
    addEventListener(type: 'change', handler: (dims: { window: any; screen: any }) => void): { remove: () => void };
  };

  export const Alert: {
    alert(
      title: string,
      message?: string,
      buttons?: Array<{ text?: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' }>
    ): void;
  };

  export const KeyboardAvoidingView: FC<ViewProps & { behavior?: 'height' | 'position' | 'padding'; enabled?: boolean }>;
  export const Switch: FC<{ value?: boolean; onValueChange?: (value: boolean) => void; disabled?: boolean; trackColor?: any; thumbColor?: string }>;
  export const Modal: FC<{ visible?: boolean; transparent?: boolean; animationType?: 'none' | 'slide' | 'fade'; onRequestClose?: () => void; children?: ReactNode }>;
  export const StatusBar: FC<{ barStyle?: 'default' | 'light-content' | 'dark-content'; backgroundColor?: string }>;
}

declare module 'react-native-web' {
  export * from 'react-native';
  import { ReactNode } from 'react';
  export const AppRegistry: {
    registerComponent(appKey: string, componentProvider: () => any): void;
    runApplication(appKey: string, appParameters: { rootTag: HTMLElement | null; initialProps?: any }): void;
  };
}
`;

export const PACKAGE_TYPINGS: Record<string, string> = {
  axios: `
declare module 'axios' {
  export interface AxiosRequestConfig<D = any> {
    url?: string;
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | string;
    baseURL?: string;
    headers?: Record<string, string>;
    params?: Record<string, any>;
    data?: D;
    timeout?: number;
    signal?: AbortSignal;
  }
  export interface AxiosResponse<T = any> {
    data: T;
    status: number;
    statusText: string;
    headers: Record<string, string>;
    config: AxiosRequestConfig;
  }
  export class AxiosError<T = unknown> extends Error {
    code?: string;
    config?: AxiosRequestConfig;
    response?: AxiosResponse<T>;
    isAxiosError: boolean;
  }
  export interface AxiosInstance {
    get<T = any>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    post<T = any, D = any>(url: string, data?: D, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    put<T = any, D = any>(url: string, data?: D, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    patch<T = any, D = any>(url: string, data?: D, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>>;
    create(config?: AxiosRequestConfig): AxiosInstance;
    defaults: AxiosRequestConfig;
  }
  export function isAxiosError<T = any>(payload: any): payload is AxiosError<T>;
  const axios: AxiosInstance;
  export default axios;
}
`,
  zustand: `
declare module 'zustand' {
  export type StateCreator<T> = (
    set: (partial: T | Partial<T> | ((state: T) => T | Partial<T>), replace?: boolean) => void,
    get: () => T
  ) => T;
  export interface UseBoundStore<T> {
    (): T;
    <U>(selector: (state: T) => U): U;
    getState: () => T;
    setState: (partial: T | Partial<T> | ((state: T) => T | Partial<T>)) => void;
    subscribe: (listener: (state: T, prevState: T) => void) => () => void;
  }
  export function create<T>(): (initializer: StateCreator<T>) => UseBoundStore<T>;
  export function create<T>(initializer: StateCreator<T>): UseBoundStore<T>;
}
`,
  '@reduxjs/toolkit': `
declare module '@reduxjs/toolkit' {
  export interface PayloadAction<P = void, T extends string = string> {
    payload: P;
    type: T;
  }
  export type CaseReducer<S, A extends PayloadAction<any> = PayloadAction<any>> = (state: S, action: A) => S | void;
  export interface Slice<State = any, CaseReducers = any> {
    name: string;
    reducer: (state: State | undefined, action: any) => State;
    actions: { [K in keyof CaseReducers]: (...args: any[]) => PayloadAction<any> };
  }
  export function createSlice<State, Reducers extends Record<string, CaseReducer<State, any>>>(options: {
    name: string;
    initialState: State;
    reducers: Reducers;
  }): Slice<State, Reducers>;
  export function configureStore<S = any>(options: {
    reducer: Record<string, (state: any, action: any) => any> | ((state: S, action: any) => S);
  }): {
    dispatch: (action: any) => any;
    getState: () => S;
    subscribe: (listener: () => void) => () => void;
  };
  export function createSelector<S, R1, Res>(
    s1: (state: S) => R1,
    combiner: (r1: R1) => Res
  ): (state: S) => Res;
  export function createAsyncThunk<Returned, ThunkArg = void>(
    typePrefix: string,
    payloadCreator: (arg: ThunkArg) => Promise<Returned>
  ): any;
}
`,
  'react-redux': `
declare module 'react-redux' {
  import { ReactNode } from 'react';
  export function Provider(props: { store: any; children?: ReactNode }): ReactNode;
  export function useSelector<TState = any, Selected = unknown>(selector: (state: TState) => Selected): Selected;
  export function useDispatch<TDispatch = (action: any) => any>(): TDispatch;
}
`,
  lodash: `
declare module 'lodash' {
  export interface DebouncedFunc<T extends (...args: any[]) => any> {
    (...args: Parameters<T>): ReturnType<T> | undefined;
    cancel(): void;
    flush(): ReturnType<T> | undefined;
  }
  export function debounce<T extends (...args: any[]) => any>(
    func: T,
    wait?: number,
    options?: { leading?: boolean; trailing?: boolean; maxWait?: number }
  ): DebouncedFunc<T>;
  export function throttle<T extends (...args: any[]) => any>(
    func: T,
    wait?: number,
    options?: { leading?: boolean; trailing?: boolean }
  ): DebouncedFunc<T>;
  export function cloneDeep<T>(value: T): T;
  export function uniqBy<T>(array: readonly T[], iteratee: ((item: T) => any) | keyof T): T[];
  export function groupBy<T>(collection: readonly T[], iteratee: ((item: T) => any) | keyof T): Record<string, T[]>;
  export function isEqual(value: any, other: any): boolean;
}
`,
  dayjs: `
declare module 'dayjs' {
  export type ConfigType = string | number | Date | Dayjs | null | undefined;
  export interface Dayjs {
    format(template?: string): string;
    add(value: number, unit: 'day' | 'days' | 'month' | 'year' | 'hour' | 'minute'): Dayjs;
    subtract(value: number, unit: 'day' | 'days' | 'month' | 'year' | 'hour' | 'minute'): Dayjs;
    diff(date?: ConfigType, unit?: 'day' | 'hour' | 'minute' | 'second'): number;
    isBefore(date?: ConfigType): boolean;
    isAfter(date?: ConfigType): boolean;
    toISOString(): string;
    valueOf(): number;
  }
  function dayjs(date?: ConfigType): Dayjs;
  export default dayjs;
}
`,
  zod: `
declare module 'zod' {
  export interface ZodType<Output = any> {
    parse(data: unknown): Output;
    safeParse(data: unknown): { success: true; data: Output } | { success: false; error: { issues: Array<{ path: (string | number)[]; message: string }> } };
    optional(): ZodType<Output | undefined>;
    nullable(): ZodType<Output | null>;
    default(value: Output): ZodType<Output>;
    _output: Output;
  }
  export interface ZodString extends ZodType<string> {
    min(length: number, message?: string): ZodString;
    max(length: number, message?: string): ZodString;
    email(message?: string): ZodString;
    url(message?: string): ZodString;
    trim(): ZodString;
  }
  export interface ZodNumber extends ZodType<number> {
    min(value: number, message?: string): ZodNumber;
    max(value: number, message?: string): ZodNumber;
    int(message?: string): ZodNumber;
    positive(message?: string): ZodNumber;
  }
  export interface ZodObject<T extends Record<string, ZodType<any>>> extends ZodType<{ [K in keyof T]: T[K]['_output'] }> {
    shape: T;
  }
  export namespace z {
    export type infer<T extends ZodType<any>> = T['_output'];
    export function string(): ZodString;
    export function number(): ZodNumber;
    export function boolean(): ZodType<boolean>;
    export function array<T extends ZodType<any>>(schema: T): ZodType<T['_output'][]>;
    export function object<T extends Record<string, ZodType<any>>>(shape: T): ZodObject<T>;
    export function enum_<U extends string, T extends readonly [U, ...U[]]>(values: T): ZodType<T[number]>;
  }
}
`,
  'react-hook-form': `
declare module 'react-hook-form' {
  import { ReactElement } from 'react';
  export type FieldValues = Record<string, any>;
  export interface RegisterOptions {
    required?: boolean | string;
    minLength?: { value: number; message: string };
    maxLength?: { value: number; message: string };
    pattern?: { value: RegExp; message: string };
    validate?: (value: any) => boolean | string;
  }
  export interface UseFormReturn<TFieldValues extends FieldValues = FieldValues> {
    register: (name: keyof TFieldValues & string, options?: RegisterOptions) => {
      name: string;
      onChange: (event: any) => void;
      onBlur: (event: any) => void;
      ref: (instance: any) => void;
    };
    handleSubmit: (onValid: (data: TFieldValues) => void | Promise<void>) => (e?: any) => Promise<void>;
    control: any;
    watch: <K extends keyof TFieldValues>(name?: K) => any;
    reset: (values?: Partial<TFieldValues>) => void;
    setValue: (name: keyof TFieldValues & string, value: any) => void;
    formState: {
      errors: Partial<Record<keyof TFieldValues, { message?: string; type?: string }>>;
      isSubmitting: boolean;
      isValid: boolean;
      isDirty: boolean;
    };
  }
  export function useForm<TFieldValues extends FieldValues = FieldValues>(options?: {
    defaultValues?: Partial<TFieldValues>;
    mode?: 'onSubmit' | 'onBlur' | 'onChange' | 'onTouched' | 'all';
  }): UseFormReturn<TFieldValues>;
  export function Controller<TFieldValues extends FieldValues = FieldValues>(props: {
    control: any;
    name: keyof TFieldValues & string;
    rules?: RegisterOptions;
    render: (args: {
      field: { onChange: (val: any) => void; onBlur: () => void; value: any; name: string };
      fieldState: { error?: { message?: string } };
    }) => ReactElement;
  }): ReactElement;
  export function useWatch(props: { control?: any; name?: string }): any;
}
`,
  '@tanstack/react-query': `
declare module '@tanstack/react-query' {
  import { ReactNode } from 'react';
  export class QueryClient {
    constructor(config?: any);
    invalidateQueries(filters?: { queryKey?: readonly unknown[] }): Promise<void>;
    setQueryData<T>(queryKey: readonly unknown[], updater: T | ((old: T | undefined) => T)): void;
  }
  export function QueryClientProvider(props: { client: QueryClient; children?: ReactNode }): ReactNode;
  export function useQuery<TData = unknown, TError = Error>(options: {
    queryKey: readonly unknown[];
    queryFn: () => Promise<TData>;
    enabled?: boolean;
    staleTime?: number;
  }): {
    data: TData | undefined;
    error: TError | null;
    isLoading: boolean;
    isFetching: boolean;
    isError: boolean;
    refetch: () => Promise<any>;
  };
  export function useMutation<TData = unknown, TVariables = void, TError = Error>(options: {
    mutationFn: (variables: TVariables) => Promise<TData>;
    onSuccess?: (data: TData, variables: TVariables) => void;
    onError?: (error: TError) => void;
  }): {
    mutate: (variables: TVariables) => void;
    mutateAsync: (variables: TVariables) => Promise<TData>;
    isPending: boolean;
    isError: boolean;
    error: TError | null;
    data: TData | undefined;
  };
  export function useQueryClient(): QueryClient;
}
`,
  prettier: `
declare module 'prettier' {
  export function format(source: string, options?: Record<string, any>): Promise<string>;
  export function check(source: string, options?: Record<string, any>): Promise<boolean>;
}
`,
};

export const TEST_RUNNER_TYPING_LIB = `
interface CodeBenchTestMatchers {
  toBe(expected: unknown): void;
  toEqual(expected: unknown): void;
  toContain(expected: unknown): void;
  toHaveLength(expected: number): void;
  toBeTruthy(): void;
  toBeFalsy(): void;
  toBeDefined(): void;
  toBeNull(): void;
  toBeGreaterThan(expected: number): void;
  toBeLessThan(expected: number): void;
  toThrow(expectedMsg?: string): void;
  readonly not: CodeBenchTestMatchers;
}

declare function describe(name: string, fn: () => void): void;
declare function it(name: string, fn: () => void | Promise<void>): void;
declare function test(name: string, fn: () => void | Promise<void>): void;
declare function expect(actual: unknown): CodeBenchTestMatchers;
`;

export const KNOWN_SYMBOLS: KnownSymbolExport[] = [
  // React hooks & helpers
  { symbol: 'useState', module: 'react', description: 'React state hook' },
  { symbol: 'useEffect', module: 'react', description: 'React side-effect hook' },
  { symbol: 'useMemo', module: 'react', description: 'Memoize expensive calculations' },
  { symbol: 'useCallback', module: 'react', description: 'Memoize callback reference' },
  { symbol: 'useRef', module: 'react', description: 'Mutable ref container' },
  { symbol: 'useReducer', module: 'react', description: 'Reducer-based state hook' },
  { symbol: 'useContext', module: 'react', description: 'Consume a React context' },
  { symbol: 'createContext', module: 'react', description: 'Create a React context' },
  { symbol: 'memo', module: 'react', description: 'Memoize functional component' },
  { symbol: 'Component', module: 'react', description: 'React class component base' },
  { symbol: 'FC', module: 'react', isType: true, description: 'React FunctionComponent type' },
  { symbol: 'ReactNode', module: 'react', isType: true, description: 'Renderable React node type' },
  { symbol: 'ErrorInfo', module: 'react', isType: true, description: 'React ErrorBoundary info' },

  // React Native components & APIs
  { symbol: 'View', module: 'react-native', description: 'React Native layout container' },
  { symbol: 'Text', module: 'react-native', description: 'React Native text display component' },
  { symbol: 'FlatList', module: 'react-native', description: 'Performant virtualized list' },
  { symbol: 'SectionList', module: 'react-native', description: 'Sectioned virtualized list' },
  {
    symbol: 'TouchableOpacity',
    module: 'react-native',
    description: 'Touchable button with opacity feedback',
  },
  {
    symbol: 'Pressable',
    module: 'react-native',
    description: 'Modern press interaction component',
  },
  { symbol: 'ScrollView', module: 'react-native', description: 'Scrollable container' },
  { symbol: 'SafeAreaView', module: 'react-native', description: 'Safe area layout wrapper' },
  { symbol: 'TextInput', module: 'react-native', description: 'Text input field' },
  { symbol: 'ActivityIndicator', module: 'react-native', description: 'Loading spinner' },
  { symbol: 'RefreshControl', module: 'react-native', description: 'Pull-to-refresh control' },
  { symbol: 'Image', module: 'react-native', description: 'Image display component' },
  { symbol: 'StyleSheet', module: 'react-native', description: 'React Native style registry' },
  { symbol: 'Platform', module: 'react-native', description: 'Platform detection utility' },
  { symbol: 'Dimensions', module: 'react-native', description: 'Screen & window dimensions' },
  { symbol: 'Alert', module: 'react-native', description: 'Native alert dialog' },
  { symbol: 'Switch', module: 'react-native', description: 'Boolean toggle switch' },
  { symbol: 'Modal', module: 'react-native', description: 'Modal overlay container' },
  {
    symbol: 'KeyboardAvoidingView',
    module: 'react-native',
    description: 'Keyboard-aware layout wrapper',
  },
  {
    symbol: 'ListRenderItem',
    module: 'react-native',
    isType: true,
    description: 'FlatList renderItem callback type',
  },

  // Common packages
  { symbol: 'axios', module: 'axios', isDefault: true, description: 'Axios HTTP client instance' },
  { symbol: 'isAxiosError', module: 'axios', description: 'Type guard for AxiosError' },
  { symbol: 'AxiosError', module: 'axios', isType: true, description: 'Axios error class' },
  { symbol: 'create', module: 'zustand', description: 'Create a Zustand store hook' },
  { symbol: 'configureStore', module: '@reduxjs/toolkit', description: 'Configure a Redux store' },
  {
    symbol: 'createSlice',
    module: '@reduxjs/toolkit',
    description: 'Create a Redux Toolkit slice',
  },
  { symbol: 'createSelector', module: '@reduxjs/toolkit', description: 'Memoized Redux selector' },
  {
    symbol: 'createAsyncThunk',
    module: '@reduxjs/toolkit',
    description: 'Async thunk action creator',
  },
  { symbol: 'Provider', module: 'react-redux', description: 'Redux store Provider' },
  { symbol: 'useSelector', module: 'react-redux', description: 'Read state from Redux store' },
  { symbol: 'useDispatch', module: 'react-redux', description: 'Get Redux dispatch function' },
  { symbol: 'debounce', module: 'lodash', description: 'Debounce function invocations' },
  { symbol: 'throttle', module: 'lodash', description: 'Throttle function invocations' },
  { symbol: 'cloneDeep', module: 'lodash', description: 'Deep clone objects/arrays' },
  { symbol: 'dayjs', module: 'dayjs', isDefault: true, description: 'Day.js date utility' },
  { symbol: 'z', module: 'zod', description: 'Zod schema builder namespace' },
  { symbol: 'useForm', module: 'react-hook-form', description: 'React Hook Form controller hook' },
  {
    symbol: 'Controller',
    module: 'react-hook-form',
    description: 'Controlled input wrapper for React Native/UI',
  },
  { symbol: 'QueryClient', module: '@tanstack/react-query', description: 'TanStack Query client' },
  {
    symbol: 'QueryClientProvider',
    module: '@tanstack/react-query',
    description: 'TanStack Query provider',
  },
  { symbol: 'useQuery', module: '@tanstack/react-query', description: 'Fetch & cache async data' },
  {
    symbol: 'useMutation',
    module: '@tanstack/react-query',
    description: 'Perform async mutations',
  },
];
