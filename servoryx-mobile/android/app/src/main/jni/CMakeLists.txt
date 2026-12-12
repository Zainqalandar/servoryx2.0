cmake_minimum_required(VERSION 3.13)
project(appmodules)

include("${REACT_ANDROID_DIR}/cmake-utils/ReactNative-application.cmake")

# react-native-maps 1.29.11 ships JNI generated before RN 0.89 deprecated the
# cached-method overload. RN still implements it for older generated bindings.
target_compile_options(react_codegen_RNMapsSpecs PRIVATE -Wno-error=deprecated-declarations)
