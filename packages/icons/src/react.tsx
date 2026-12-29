import type { SVGProps } from "react";
import { icons, type IconName } from "./index.js";
export type IconProps = SVGProps<SVGSVGElement> & { size?: number | string };
export function ChipIcon({
  name,
  size = 24,
  ...props
}: IconProps & { name: IconName }) {
  const icon = icons[name];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-label={icon.label}
      {...props}
    >
      <path d={icon.path} />
    </svg>
  );
}
function bind(name: IconName) {
  return (props: IconProps) => <ChipIcon {...props} name={name} />;
}
export const Cpu = bind("cpu");
export const Gpu = bind("gpu");
export const Npu = bind("npu");
export const Dsp = bind("dsp");
export const Alu = bind("alu");
export const Fpu = bind("fpu");
export const Mac = bind("mac");
export const TensorCore = bind("tensor-core");
export const Dma = bind("dma");
export const Vector = bind("vector");
export const Sram = bind("sram");
export const Dram = bind("dram");
export const Rom = bind("rom");
export const Flash = bind("flash");
export const Cache = bind("cache");
export const Fifo = bind("fifo");
export const Hbm = bind("hbm");
export const Register = bind("register");
export const Eeprom = bind("eeprom");
export const Axi = bind("axi");
export const Ahb = bind("ahb");
export const Apb = bind("apb");
export const Noc = bind("noc");
export const Crossbar = bind("crossbar");
export const Bridge = bind("bridge");
export const Router = bind("router");
export const Bus = bind("bus");
export const SerDes = bind("ser-des");
export const Uart = bind("uart");
export const Spi = bind("spi");
export const I2c = bind("i2c");
export const Gpio = bind("gpio");
export const Can = bind("can");
export const Usb = bind("usb");
export const Pcie = bind("pcie");
export const Ethernet = bind("ethernet");
export const Timer = bind("timer");
export const Pwm = bind("pwm");
export const Adc = bind("adc");
export const Dac = bind("dac");
export const OpAmp = bind("op-amp");
export const Comparator = bind("comparator");
export const Ldo = bind("ldo");
export const Pll = bind("pll");
export const Vco = bind("vco");
export const Filter = bind("filter");
export const Pmic = bind("pmic");
export const Battery = bind("battery");
export const PowerSwitch = bind("power-switch");
export const Buck = bind("buck");
export const Boost = bind("boost");
export const PowerDomain = bind("power-domain");
export const Ground = bind("ground");
export const Fuse = bind("fuse");
export const Clock = bind("clock");
export const Crystal = bind("crystal");
export const Oscillator = bind("oscillator");
export const ClockGate = bind("clock-gate");
export const Divider = bind("divider");
export const ClockTree = bind("clock-tree");
export const Reset = bind("reset");
export const And = bind("and");
export const Or = bind("or");
export const Not = bind("not");
export const Xor = bind("xor");
export const Mux = bind("mux");
export const Dff = bind("dff");
export const Latch = bind("latch");
export const Counter = bind("counter");
export const Adder = bind("adder");
export const SecureBoot = bind("secure-boot");
export const Trng = bind("trng");
export const KeyStorage = bind("key-storage");
export const Firewall = bind("firewall");
export const Otp = bind("otp");
export const Shield = bind("shield");
export const Jtag = bind("jtag");
export const Swd = bind("swd");
export const Trace = bind("trace");
export const Breakpoint = bind("breakpoint");
export const LogicAnalyzer = bind("logic-analyzer");
export const Probe = bind("probe");
export const Die = bind("die");
export const Wafer = bind("wafer");
export const Chiplet = bind("chiplet");
export const Bga = bind("bga");
export const Tsv = bind("tsv");
export const Interposer = bind("interposer");
export const BondWire = bind("bond-wire");
export const HeatSink = bind("heat-sink");
export const Temperature = bind("temperature");
export const Pressure = bind("pressure");
export const Imu = bind("imu");
export const Camera = bind("camera");
export const Microphone = bind("microphone");
export const Light = bind("light");
export const Touch = bind("touch");
export const Ring = bind("ring");
export const Voltage = bind("voltage");
export const Buffer = bind("buffer");
