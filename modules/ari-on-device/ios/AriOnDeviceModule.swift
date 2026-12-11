import ExpoModulesCore

public final class AriOnDeviceModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AriOnDevice")

    AsyncFunction("isAvailable") { () -> [String: Any] in
      await OnDeviceAvailability.report()
    }

    AsyncFunction("transcribeFile") { (uri: String, locale: String?) -> [String: Any] in
      try await OnDeviceSpeech.transcribeFile(uri: uri, localeIdentifier: locale)
    }

    AsyncFunction("summarize") { (transcript: String) -> [String: Any] in
      try await OnDeviceLanguageModel.summarize(transcript: transcript)
    }

    AsyncFunction("analyzeSession") { (transcript: String) -> [String: Any] in
      try await OnDeviceLanguageModel.analyzeSession(transcript: transcript)
    }
  }
}
