import { Framework, InstalledPackageMap } from '../../core/types/common';

export interface PackageEntry {
  name: string;
  displayName: string;
  description: string;
  category: 'core' | 'common';
  versions: string[];
  defaultVersion: string;
  frameworks: Framework[];
  required?: boolean;
  environmentNote?: string;
  exportsSummary: string[];
}

export const PACKAGE_CATALOGUE: PackageEntry[] = [
  // Core Packages
  {
    name: 'react',
    displayName: 'React',
    description: 'Core React library for building component-based user interfaces.',
    category: 'core',
    versions: ['18.3.1', '18.2.0', '19.0.0'],
    defaultVersion: '18.3.1',
    frameworks: ['react', 'react-native'],
    required: true,
    exportsSummary: [
      'useState',
      'useEffect',
      'useMemo',
      'useCallback',
      'useRef',
      'useReducer',
      'useContext',
      'createContext',
      'Component',
      'memo',
    ],
  },
  {
    name: 'react-dom',
    displayName: 'React DOM',
    description: 'DOM rendering entry point for React web applications and react-native-web.',
    category: 'core',
    versions: ['18.3.1', '18.2.0', '19.0.0'],
    defaultVersion: '18.3.1',
    frameworks: ['react', 'react-native'],
    required: true,
    environmentNote: 'Used directly in React web and as the DOM bridge for React Native Web.',
    exportsSummary: ['createRoot', 'hydrateRoot', 'createPortal', 'flushSync'],
  },
  {
    name: 'react-native-web',
    displayName: 'React Native Web',
    description: 'Browser-compatible implementation of React Native components and APIs.',
    category: 'core',
    versions: ['0.19.13', '0.19.12', '0.18.12'],
    defaultVersion: '0.19.13',
    frameworks: ['react-native'],
    required: true,
    environmentNote:
      'Powers live browser preview for React Native workspaces via react-native alias.',
    exportsSummary: [
      'View',
      'Text',
      'FlatList',
      'SectionList',
      'TouchableOpacity',
      'Pressable',
      'ScrollView',
      'SafeAreaView',
      'TextInput',
      'ActivityIndicator',
      'RefreshControl',
      'Image',
      'StyleSheet',
      'Platform',
    ],
  },
  {
    name: 'typescript',
    displayName: 'TypeScript',
    description: 'Static type checking and language intelligence for JavaScript & JSX.',
    category: 'core',
    versions: ['5.6.3', '5.5.4', '5.4.5'],
    defaultVersion: '5.6.3',
    frameworks: ['react', 'react-native'],
    environmentNote: 'Active automatically when TypeScript language mode is selected.',
    exportsSummary: ['Compiler & Language Service'],
  },

  // Common Packages
  {
    name: 'axios',
    displayName: 'Axios',
    description: 'Promise-based HTTP client with interceptors, typed responses, and cancellation.',
    category: 'common',
    versions: ['1.7.9', '1.7.7', '1.6.8'],
    defaultVersion: '1.7.9',
    frameworks: ['react', 'react-native'],
    exportsSummary: ['axios', 'AxiosInstance', 'AxiosResponse', 'AxiosError', 'isAxiosError'],
  },
  {
    name: 'zustand',
    displayName: 'Zustand',
    description: 'Lightweight, hook-first state management with minimal boilerplate.',
    category: 'common',
    versions: ['5.0.2', '4.5.5', '4.4.7'],
    defaultVersion: '4.5.5',
    frameworks: ['react', 'react-native'],
    exportsSummary: ['create', 'createStore', 'useStore'],
  },
  {
    name: '@reduxjs/toolkit',
    displayName: 'Redux Toolkit',
    description: 'Official batteries-included toolset for predictable Redux state management.',
    category: 'common',
    versions: ['2.5.0', '2.3.0', '1.9.7'],
    defaultVersion: '2.5.0',
    frameworks: ['react', 'react-native'],
    environmentNote: 'Pairs cleanly with react-redux or standalone store subscriptions.',
    exportsSummary: ['configureStore', 'createSlice', 'createAsyncThunk', 'createSelector'],
  },
  {
    name: 'react-redux',
    displayName: 'React Redux',
    description: 'Official React bindings (Provider, useSelector, useDispatch) for Redux stores.',
    category: 'common',
    versions: ['9.2.0', '9.1.2', '8.1.3'],
    defaultVersion: '9.2.0',
    frameworks: ['react', 'react-native'],
    exportsSummary: ['Provider', 'useSelector', 'useDispatch', 'useStore'],
  },
  {
    name: 'lodash',
    displayName: 'Lodash',
    description: 'Modular utility library for debounce, throttle, deep cloning, and collections.',
    category: 'common',
    versions: ['4.17.21'],
    defaultVersion: '4.17.21',
    frameworks: ['react', 'react-native'],
    exportsSummary: ['debounce', 'throttle', 'cloneDeep', 'uniqBy', 'groupBy', 'isEqual'],
  },
  {
    name: 'dayjs',
    displayName: 'Day.js',
    description: 'Fast 2kB immutable date library with Moment.js-compatible API.',
    category: 'common',
    versions: ['1.11.13', '1.11.12', '1.11.10'],
    defaultVersion: '1.11.13',
    frameworks: ['react', 'react-native'],
    exportsSummary: ['dayjs', 'Dayjs', 'ConfigType'],
  },
  {
    name: 'zod',
    displayName: 'Zod',
    description: 'TypeScript-first schema declaration and runtime validation library.',
    category: 'common',
    versions: ['3.24.1', '3.23.8', '3.22.4'],
    defaultVersion: '3.24.1',
    frameworks: ['react', 'react-native'],
    exportsSummary: ['z', 'ZodError', 'ZodSchema', 'infer'],
  },
  {
    name: 'react-hook-form',
    displayName: 'React Hook Form',
    description: 'Performant, flexible, and extensible forms with easy validation.',
    category: 'common',
    versions: ['7.54.2', '7.53.2', '7.51.5'],
    defaultVersion: '7.54.2',
    frameworks: ['react', 'react-native'],
    environmentNote:
      'Works with both HTML inputs (React) and Controller + TextInput (React Native).',
    exportsSummary: ['useForm', 'Controller', 'useWatch', 'useFormContext', 'FormProvider'],
  },
  {
    name: '@tanstack/react-query',
    displayName: 'TanStack Query',
    description: 'Powerful asynchronous state, caching, pagination, and server-state sync.',
    category: 'common',
    versions: ['5.62.11', '5.59.20', '4.36.1'],
    defaultVersion: '5.62.11',
    frameworks: ['react', 'react-native'],
    exportsSummary: [
      'QueryClient',
      'QueryClientProvider',
      'useQuery',
      'useMutation',
      'useInfiniteQuery',
      'useQueryClient',
    ],
  },
  {
    name: 'prettier',
    displayName: 'Prettier',
    description: 'Opinionated code formatter integrated into CodeBench editor actions.',
    category: 'common',
    versions: ['3.4.2', '3.3.3'],
    defaultVersion: '3.4.2',
    frameworks: ['react', 'react-native'],
    environmentNote:
      'Built into CodeBench formatting pipeline; add here to include in package.json.',
    exportsSummary: ['format', 'check'],
  },
];

export function getDefaultDependencies(
  framework: Framework,
  includeTypeScript: boolean,
  extra: string[] = []
): InstalledPackageMap {
  const deps: InstalledPackageMap = {
    react: '18.3.1',
    'react-dom': '18.3.1',
  };

  if (framework === 'react-native') {
    deps['react-native-web'] = '0.19.13';
  }

  if (includeTypeScript) {
    deps.typescript = '5.6.3';
  }

  for (const pkgName of extra) {
    const entry = PACKAGE_CATALOGUE.find((p) => p.name === pkgName);
    if (entry) {
      deps[entry.name] = entry.defaultVersion;
    }
  }

  return deps;
}
