import type {NextConfig} from 'next';

const config: NextConfig = {
  devIndicators: false,
  webpack(config, {isServer}) {
    // The WebGL 2 viewer loads its scene modules asynchronously on modern browsers.
    if (!isServer) {
      config.output.environment = {...config.output.environment, asyncFunction: true};
    }
    return config;
  }
};
export default config;
