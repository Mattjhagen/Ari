import ExpoModulesCore

final class OnDeviceException: GenericException<String> {
  override var reason: String { param }
}
