// Headless OCRTool bridge. Run with `swift`; no model inference or model tokens.
import Foundation
import FoundationModels
import ImageIO
import _Vision_FoundationModels

// OCRTool resolves ImageReference labels from its session's transcript. This
// deterministic executor supplies exactly one tool call and copies its output.
// It never invokes SystemLanguageModel or asks a model to transcribe the image.
struct OCRModel: LanguageModel {
    let capabilities = LanguageModelCapabilities([.vision, .toolCalling])
    let executorConfiguration = 0

    struct Executor: LanguageModelExecutor {
        typealias Model = OCRModel
        init(configuration: Int) {}

        func respond(to request: LanguageModelExecutorGenerationRequest, model: OCRModel,
                     streamingInto channel: LanguageModelExecutorGenerationChannel) async throws {
            switch request.transcript.last {
            case .prompt:
                await channel.send(.toolCalls(action: .toolCall(
                    id: "ocr", name: OCRTool().name,
                    action: .appendArguments(
                        "{\"image\":{\"attachmentLabel\":\"page\"}}", tokenCount: 0))))
            case .toolOutput(let output):
                for segment in output.segments {
                    guard case .text(let text) = segment else {
                        throw BridgeError.invalidOutput
                    }
                    await channel.send(.response(action: .appendText(text.content, tokenCount: 0)))
                }
            default:
                throw BridgeError.invalidOutput
            }
        }
    }
}

enum BridgeError: Error { case invalidInput, invalidOutput }
struct Input: Decodable { let images: [String] }
struct Output: Encodable { let texts: [String] }

do {
    let input = try JSONDecoder().decode(Input.self, from: FileHandle.standardInput.readDataToEndOfFile())
    var texts: [String] = []
    for url in input.images {
        guard let comma = url.firstIndex(of: ","),
              let bytes = Data(base64Encoded: String(url[url.index(after: comma)...]), options: .ignoreUnknownCharacters),
              let source = CGImageSourceCreateWithData(bytes as CFData, nil),
              let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
            throw BridgeError.invalidInput
        }
        let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any]
        let orientation = properties?[kCGImagePropertyOrientation] as? UInt32
        let session = LanguageModelSession(model: OCRModel(), tools: [OCRTool()])
        let response = try await session.respond {
            Attachment(image, orientation: orientation.flatMap(CGImagePropertyOrientation.init(rawValue:))).label("page")
        }
        texts.append(response.content)
    }
    FileHandle.standardOutput.write(try JSONEncoder().encode(Output(texts: texts)))
} catch {
    FileHandle.standardError.write(Data("Vision OCRTool: \(error)\n".utf8))
    exit(1)
}
